package com.careflow.hms;

import com.careflow.hms.identity.AccountPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import java.util.UUID;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/departments")
class DepartmentController {
 record Input(@NotBlank @Size(max=150) String name, @Size(max=50) String code,
              @Size(max=500) String description, @NotNull Boolean active, Long version) {}
 record Department(UUID id,String name,String code,String description,boolean active,long version) {}
 private final JdbcTemplate jdbc;
 DepartmentController(JdbcTemplate jdbc) { this.jdbc=jdbc; }
 private void session(HttpServletRequest request) {
  var session=request.getSession(false);
  if(session==null || session.getAttribute("SPRING_SECURITY_CONTEXT")==null || request.getHeader("Authorization")!=null)
   throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
 }
 private void audit(UUID actor,String action,UUID id) {
  jdbc.update("INSERT INTO audit_logs(id,actor_user_id,action,target_type,target_id,outcome) VALUES (?,?,?,'DEPARTMENT',?,'SUCCESS')",UUID.randomUUID(),actor,action,id);
 }
 private Department row(java.sql.ResultSet r,int n) throws java.sql.SQLException {
  return new Department(r.getObject("id",UUID.class),r.getString("name"),r.getString("code"),r.getString("description"),r.getBoolean("active"),r.getLong("version"));
 }
 private Department load(UUID id) {
  var rows=jdbc.query("SELECT id,name,code,description,active,version FROM departments WHERE id=?",this::row,id);
  if(rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
  return rows.getFirst();
 }
 private String optional(String value) { return value==null || value.isBlank()?null:value.trim(); }
 @GetMapping @Transactional
 List<Department> list(@RequestParam(defaultValue="") String query,@RequestParam(defaultValue="0") int offset,
                       @RequestParam(defaultValue="25") int limit,@AuthenticationPrincipal AccountPrincipal actor,HttpServletRequest request) {
  session(request);
  if(query.length()>150 || offset<0 || limit<1 || limit>100) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
  String term=query.trim().toLowerCase(java.util.Locale.ROOT).replace("\\","\\\\").replace("%","\\%").replace("_","\\_");
  var result=jdbc.query("SELECT id,name,code,description,active,version FROM departments WHERE lower(name) LIKE ? ESCAPE '\\' ORDER BY lower(name),id LIMIT ? OFFSET ?",this::row,"%"+term+"%",limit,offset);
  audit(actor.id(),"DEPARTMENT_LIST",null);return result;
 }
 @PostMapping @ResponseStatus(HttpStatus.CREATED) @Transactional
 Department create(@Valid @RequestBody Input input,@AuthenticationPrincipal AccountPrincipal actor,HttpServletRequest request) {
  session(request);UUID id=UUID.randomUUID();
  jdbc.update("INSERT INTO departments(id,name,code,description,active) VALUES (?,?,?,?,?)",id,input.name().trim(),optional(input.code()),optional(input.description()),input.active());
  audit(actor.id(),"DEPARTMENT_CREATE",id);return load(id);
 }
 @PostMapping("/{id}") @Transactional
 Department update(@PathVariable UUID id,@Valid @RequestBody Input input,@AuthenticationPrincipal AccountPrincipal actor,HttpServletRequest request) {
  session(request);
  if(input.version()==null || input.version()<0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
  var versions=jdbc.query("SELECT version FROM departments WHERE id=? FOR UPDATE",(r,n)->r.getLong(1),id);
  if(versions.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
  if(!versions.getFirst().equals(input.version())) throw new ResponseStatusException(HttpStatus.CONFLICT,"Department was changed by another user");
  if(!input.active() && Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS (SELECT 1 FROM appointments WHERE department_id=? AND status='SCHEDULED' AND starts_at>now())",Boolean.class,id)))
   throw new ResponseStatusException(HttpStatus.CONFLICT,"Department has future appointments");
  jdbc.update("UPDATE departments SET name=?,code=?,description=?,active=?,version=version+1,updated_at=now() WHERE id=?",input.name().trim(),optional(input.code()),optional(input.description()),input.active(),id);
  audit(actor.id(),"DEPARTMENT_UPDATE",id);return load(id);
 }
 @ExceptionHandler({org.springframework.web.bind.MethodArgumentNotValidException.class,org.springframework.http.converter.HttpMessageNotReadableException.class}) @ResponseStatus(HttpStatus.BAD_REQUEST) void invalid() {}
 @ExceptionHandler(DuplicateKeyException.class) @ResponseStatus(HttpStatus.CONFLICT) void duplicate() {}
 @ExceptionHandler(DataAccessException.class) @ResponseStatus(HttpStatus.INTERNAL_SERVER_ERROR) void databaseFailure() {}
}
