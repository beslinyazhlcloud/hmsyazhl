package com.careflow.hms;

import com.careflow.hms.identity.AccountPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/staff-assignments")
class StaffAssignmentController {
 record Input(@NotNull UUID staffId,@NotNull UUID departmentId) {}
 record Assignment(UUID id,UUID staffId,UUID departmentId,Instant assignedAt,Instant endedAt) {}
 private final JdbcTemplate jdbc;
 StaffAssignmentController(JdbcTemplate jdbc){this.jdbc=jdbc;}
 private void session(HttpServletRequest request){var s=request.getSession(false);if(s==null||s.getAttribute("SPRING_SECURITY_CONTEXT")==null||request.getHeader("Authorization")!=null)throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);}
 private void audit(UUID actor,String action,UUID target){jdbc.update("INSERT INTO audit_logs(id,actor_user_id,action,target_type,target_id,outcome) VALUES (?,?,?,'STAFF_ASSIGNMENT',?,'SUCCESS')",UUID.randomUUID(),actor,action,target);}
 private Assignment row(java.sql.ResultSet r,int n)throws java.sql.SQLException{var ended=r.getTimestamp("ended_at");return new Assignment(r.getObject("id",UUID.class),r.getObject("staff_id",UUID.class),r.getObject("department_id",UUID.class),r.getTimestamp("assigned_at").toInstant(),ended==null?null:ended.toInstant());}
 private Assignment load(UUID id){var rows=jdbc.query("SELECT id,staff_id,department_id,assigned_at,ended_at FROM staff_department_assignments WHERE id=?",this::row,id);if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND);return rows.getFirst();}
 @GetMapping @Transactional
 List<Assignment> list(@RequestParam UUID staffId,@RequestParam(defaultValue="0") int offset,@RequestParam(defaultValue="25") int limit,@AuthenticationPrincipal AccountPrincipal actor,HttpServletRequest request){
  session(request);if(offset<0||limit<1||limit>100)throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
  var rows=jdbc.query("SELECT id,staff_id,department_id,assigned_at,ended_at FROM staff_department_assignments WHERE staff_id=? ORDER BY assigned_at DESC,id LIMIT ? OFFSET ?",this::row,staffId,limit,offset);audit(actor.id(),"STAFF_ASSIGNMENTS_READ",staffId);return rows;
 }
 @PostMapping @ResponseStatus(HttpStatus.CREATED) @Transactional
 Assignment create(@Valid @RequestBody Input input,@AuthenticationPrincipal AccountPrincipal actor,HttpServletRequest request){
  session(request);var staff=jdbc.query("SELECT s.active AND s.clinical_authorized AND u.status='ACTIVE' FROM staff s JOIN users u ON u.id=s.user_id WHERE s.id=? FOR UPDATE OF s",(r,n)->r.getBoolean(1),input.staffId());
  if(staff.isEmpty()||!staff.getFirst())throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Active clinically authorized staff required");
  var department=jdbc.query("SELECT active FROM departments WHERE id=? FOR SHARE",(r,n)->r.getBoolean(1),input.departmentId());
  if(department.isEmpty()||!department.getFirst())throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Active department required");
  if(Boolean.TRUE.equals(jdbc.queryForObject("SELECT department_id=? FROM staff WHERE id=?",Boolean.class,input.departmentId(),input.staffId())))throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Department is already the primary assignment");
  UUID id=UUID.randomUUID();jdbc.update("INSERT INTO staff_department_assignments(id,staff_id,department_id) VALUES (?,?,?)",id,input.staffId(),input.departmentId());audit(actor.id(),"STAFF_ASSIGNMENT_CREATE",id);return load(id);
 }
 @PostMapping("/{id}/end") @Transactional
 Assignment end(@PathVariable UUID id,@AuthenticationPrincipal AccountPrincipal actor,HttpServletRequest request){
  session(request);Assignment existing=load(id);
  jdbc.query("SELECT id FROM staff WHERE id=? FOR UPDATE",(r,n)->r.getObject(1,UUID.class),existing.staffId());
  existing=load(id);if(existing.endedAt()!=null)throw new ResponseStatusException(HttpStatus.CONFLICT,"Assignment already ended");
  if(Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM appointments WHERE doctor_staff_id=? AND department_id=? AND status='SCHEDULED' AND starts_at>now())",Boolean.class,existing.staffId(),existing.departmentId())))throw new ResponseStatusException(HttpStatus.CONFLICT,"Assignment has future appointments");
  jdbc.update("UPDATE staff_department_assignments SET ended_at=now() WHERE id=? AND ended_at IS NULL",id);audit(actor.id(),"STAFF_ASSIGNMENT_END",id);return load(id);
 }
 @ExceptionHandler({org.springframework.web.bind.MethodArgumentNotValidException.class,org.springframework.http.converter.HttpMessageNotReadableException.class}) @ResponseStatus(HttpStatus.BAD_REQUEST) void invalid(){}
 @ExceptionHandler(org.springframework.dao.DuplicateKeyException.class) @ResponseStatus(HttpStatus.CONFLICT) void duplicate(){}
}
