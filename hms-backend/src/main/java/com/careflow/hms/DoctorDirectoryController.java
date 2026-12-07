package com.careflow.hms;

import com.careflow.hms.identity.AccountPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Lists clinically authorized staff without exposing account or credential data. */
@RestController
@RequestMapping("/api/v1/doctors")
class DoctorDirectoryController {
 record Doctor(UUID id, String displayName, String profession, UUID departmentId, boolean active, String version) {}
 record CreateDoctor(@NotNull UUID userId,@NotNull UUID departmentId,@NotBlank @Size(max=200) String displayName,@NotBlank @Size(max=80) String profession) {}
 record UpdateDoctor(@NotNull UUID departmentId,@NotBlank @Size(max=200) String displayName,@NotBlank @Size(max=80) String profession,@NotNull Boolean active,@NotBlank @Size(max=20) String version) {}
 private final JdbcTemplate jdbc;
 DoctorDirectoryController(JdbcTemplate jdbc) { this.jdbc=jdbc; }
 private void session(HttpServletRequest request) {
  var s=request.getSession(false);
  if(s==null || s.getAttribute("SPRING_SECURITY_CONTEXT")==null || request.getHeader("Authorization")!=null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
 }
 private void audit(UUID actor,String action,UUID id) { jdbc.update("INSERT INTO audit_logs(id,actor_user_id,action,target_type,target_id,outcome) VALUES (?,? ,?,'STAFF',?,'SUCCESS')",UUID.randomUUID(),actor,action,id); }
 private Doctor load(UUID id) {
  var rows=jdbc.query("SELECT s.id,s.display_name,s.profession,s.department_id,s.active AND u.status='ACTIVE' AS active,s.xmin::text AS version FROM staff s JOIN users u ON u.id=s.user_id WHERE s.id=? AND s.clinical_authorized",(r,n)->new Doctor(r.getObject(1,UUID.class),r.getString(2),r.getString(3),r.getObject(4,UUID.class),r.getBoolean(5),r.getString(6)),id);
  if(rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND); return rows.getFirst();
 }
 @GetMapping @Transactional
 List<Doctor> list(@RequestParam(defaultValue="") String query,@RequestParam(defaultValue="0") int offset,
                   @RequestParam(defaultValue="25") int limit,@AuthenticationPrincipal AccountPrincipal actor,HttpServletRequest request) {
  var session=request.getSession(false);
  if(session==null || session.getAttribute("SPRING_SECURITY_CONTEXT")==null || request.getHeader("Authorization")!=null)
   throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
  if(query.length()>200 || offset<0 || limit<1 || limit>100) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
  String term=query.trim().toLowerCase(Locale.ROOT).replace("\\","\\\\").replace("%","\\%").replace("_","\\_");
  var result=jdbc.query("SELECT s.id,s.display_name,s.profession,s.department_id,s.active AND u.status='ACTIVE' AS active,s.xmin::text AS version FROM staff s JOIN users u ON u.id=s.user_id WHERE s.clinical_authorized AND lower(s.display_name) LIKE ? ESCAPE '\\' ORDER BY lower(s.display_name),s.id LIMIT ? OFFSET ?",
    (r,n)->new Doctor(r.getObject("id",UUID.class),r.getString("display_name"),r.getString("profession"),r.getObject("department_id",UUID.class),r.getBoolean("active"),r.getString("version")),"%"+term+"%",limit,offset);
  jdbc.update("INSERT INTO audit_logs(id,actor_user_id,action,target_type,outcome) VALUES (?,?,'DOCTOR_DIRECTORY_READ','STAFF','SUCCESS')",UUID.randomUUID(),actor.id());
  return result;
 }
 @PostMapping @ResponseStatus(HttpStatus.CREATED) @Transactional
 Doctor create(@Valid @RequestBody CreateDoctor input,@AuthenticationPrincipal AccountPrincipal actor,HttpServletRequest request) {
  session(request);
  if(!Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM users WHERE id=? AND status='ACTIVE') AND EXISTS(SELECT 1 FROM departments WHERE id=? AND active)",Boolean.class,input.userId(),input.departmentId()))) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Active account and department required");
  UUID id=UUID.randomUUID();jdbc.update("INSERT INTO staff(id,user_id,department_id,display_name,profession,clinical_authorized,active) VALUES (?,?,?,?,?,true,true)",id,input.userId(),input.departmentId(),input.displayName().trim(),input.profession().trim());
  audit(actor.id(),"DOCTOR_CREATE",id);return load(id);
 }
 @PostMapping("/{id}") @Transactional
 Doctor update(@PathVariable UUID id,@Valid @RequestBody UpdateDoctor input,@AuthenticationPrincipal AccountPrincipal actor,HttpServletRequest request) {
  session(request);
  var rows=jdbc.query("SELECT xmin::text FROM staff WHERE id=? AND clinical_authorized FOR UPDATE",(r,n)->r.getString(1),id);
  if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND);
  if(!rows.getFirst().equals(input.version()))throw new ResponseStatusException(HttpStatus.CONFLICT,"Staff record changed");
  if(!Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM departments WHERE id=? AND active)",Boolean.class,input.departmentId())))throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Active department required");
  if((!input.active() || !input.departmentId().equals(load(id).departmentId())) && Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM appointments WHERE doctor_staff_id=? AND status='SCHEDULED' AND starts_at>now())",Boolean.class,id)))throw new ResponseStatusException(HttpStatus.CONFLICT,"Staff member has future appointments");
  jdbc.update("UPDATE staff SET department_id=?,display_name=?,profession=?,active=? WHERE id=?",input.departmentId(),input.displayName().trim(),input.profession().trim(),input.active(),id);
  audit(actor.id(),"DOCTOR_UPDATE",id);return load(id);
 }
 @ExceptionHandler({org.springframework.web.bind.MethodArgumentNotValidException.class,org.springframework.http.converter.HttpMessageNotReadableException.class}) @ResponseStatus(HttpStatus.BAD_REQUEST) void invalid() {}
 @ExceptionHandler(org.springframework.dao.DuplicateKeyException.class) @ResponseStatus(HttpStatus.CONFLICT) void duplicate() {}
}
