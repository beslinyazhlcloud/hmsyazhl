package com.careflow.hms;

import com.careflow.hms.identity.AccountPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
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
@RequestMapping("/api/v1/opd/visits")
class OpdVisitController {
 enum VisitType { NEW, FOLLOW_UP }
 enum Status { REGISTERED, WAITING, CANCELLED }
 record Create(@NotNull UUID patientId, @NotNull UUID departmentId, @NotNull UUID doctorId,
               @NotNull VisitType visitType, @NotBlank @Size(max=1000) String reason) {
  @Override public String toString(){ return "Create[redacted]"; }
 }
 record Change(@NotNull @PositiveOrZero Long version, @NotNull Status status) {}
 record Visit(UUID id, UUID patientId, UUID departmentId, UUID doctorId, String visitType,
              String reason, String status, long version, Instant createdAt) {
  @Override public String toString(){ return "Visit[redacted]"; }
 }
 private final JdbcTemplate jdbc;
 OpdVisitController(JdbcTemplate jdbc){this.jdbc=jdbc;}
 private void session(HttpServletRequest req){var s=req.getSession(false);if(s==null||s.getAttribute("SPRING_SECURITY_CONTEXT")==null||req.getHeader("Authorization")!=null)throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);}
 private void audit(UUID actor,String action,UUID id){jdbc.update("INSERT INTO audit_logs(id,actor_user_id,action,target_type,target_id,outcome) VALUES (?,?,?,'OPD_VISIT',?,'SUCCESS')",UUID.randomUUID(),actor,action,id);}
 private Visit row(java.sql.ResultSet r,int n) throws java.sql.SQLException {return new Visit(r.getObject("id",UUID.class),r.getObject("patient_id",UUID.class),r.getObject("department_id",UUID.class),r.getObject("doctor_staff_id",UUID.class),r.getString("visit_type"),r.getString("reason"),r.getString("status"),r.getLong("version"),r.getTimestamp("created_at").toInstant());}
 private Visit load(UUID id){var rows=jdbc.query("SELECT * FROM opd_visits WHERE id=?",this::row,id);if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND);return rows.getFirst();}
 @GetMapping @Transactional
 List<Visit> list(@RequestParam(defaultValue="0") int offset,@RequestParam(defaultValue="25") int limit,@AuthenticationPrincipal AccountPrincipal actor,HttpServletRequest req){session(req);if(offset<0||limit<1||limit>100)throw new ResponseStatusException(HttpStatus.BAD_REQUEST);var result=jdbc.query("SELECT * FROM opd_visits ORDER BY created_at DESC,id LIMIT ? OFFSET ?",this::row,limit,offset);audit(actor.id(),"OPD_LIST",null);return result;}
 @GetMapping("/{id}") @Transactional
 Visit read(@PathVariable UUID id,@AuthenticationPrincipal AccountPrincipal actor,HttpServletRequest req){session(req);var result=load(id);audit(actor.id(),"OPD_READ",id);return result;}
 @PostMapping @ResponseStatus(HttpStatus.CREATED) @Transactional
 Visit create(@Valid @RequestBody Create input,@AuthenticationPrincipal AccountPrincipal actor,HttpServletRequest req){
  session(req);
  var dept=jdbc.query("SELECT active FROM departments WHERE id=? FOR SHARE",(r,n)->r.getBoolean(1),input.departmentId());
  var staff=jdbc.query("SELECT s.id FROM staff s JOIN users u ON u.id=s.user_id WHERE s.id=? AND s.active AND s.clinical_authorized AND u.status='ACTIVE' AND (s.department_id=? OR EXISTS (SELECT 1 FROM staff_department_assignments a WHERE a.staff_id=s.id AND a.department_id=? AND a.ended_at IS NULL)) FOR SHARE OF s",(r,n)->r.getObject(1,UUID.class),input.doctorId(),input.departmentId(),input.departmentId());
  if(dept.isEmpty()||!dept.getFirst()||staff.isEmpty()||!Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM patient_registration WHERE id=?)",Boolean.class,input.patientId())))throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid patient, department or doctor");
  UUID id=UUID.randomUUID();jdbc.update("INSERT INTO opd_visits(id,patient_id,department_id,doctor_staff_id,visit_type,reason) VALUES (?,?,?,?,?,?)",id,input.patientId(),input.departmentId(),input.doctorId(),input.visitType().name(),input.reason().trim());audit(actor.id(),"OPD_CREATE",id);return load(id);
 }
 @PostMapping("/{id}/status") @Transactional
 Visit change(@PathVariable UUID id,@Valid @RequestBody Change change,@AuthenticationPrincipal AccountPrincipal actor,HttpServletRequest req){session(req);var visit=load(id);if(visit.version()!=change.version())throw new ResponseStatusException(HttpStatus.CONFLICT,"Visit changed by another user");if(visit.status().equals("CANCELLED"))throw new ResponseStatusException(HttpStatus.CONFLICT,"Cancelled visits cannot be changed");int count=jdbc.update("UPDATE opd_visits SET status=?,version=version+1,updated_at=now() WHERE id=? AND version=? AND status<>'CANCELLED'",change.status().name(),id,change.version());if(count!=1)throw new ResponseStatusException(HttpStatus.CONFLICT,"Visit changed by another user");audit(actor.id(),change.status()==Status.CANCELLED?"OPD_CANCEL":"OPD_UPDATE",id);return load(id);}
 @ExceptionHandler({org.springframework.web.bind.MethodArgumentNotValidException.class,org.springframework.http.converter.HttpMessageNotReadableException.class}) @ResponseStatus(HttpStatus.BAD_REQUEST) void invalid(){}
 @ExceptionHandler(org.springframework.dao.DataAccessException.class) @ResponseStatus(HttpStatus.INTERNAL_SERVER_ERROR) void databaseFailure(){}
}
