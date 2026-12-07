package com.careflow.hms;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import com.careflow.hms.identity.AccountPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/appointments")
class AppointmentController {
 record Booking(@NotNull UUID patientId,@NotNull UUID departmentId,@NotNull UUID doctorId,
   @NotNull @Future Instant startsAt,@NotNull VisitType visitType,@NotNull VisitMode visitMode,
   @Size(max=80) String referralSource,@NotNull Priority priority,@NotBlank @Size(max=1000) String reason,@Size(max=2000) String notes) {
  @Override public String toString(){return "Booking[redacted]";}
 }
 enum VisitType {NEW,FOLLOW_UP} enum VisitMode {SCHEDULED,WALK_IN} enum Priority {ROUTINE,URGENT}
 record Option(UUID id,String name,UUID departmentId) {}
 record Appointment(UUID id,UUID patientId,UUID departmentId,UUID doctorId,Instant startsAt,String visitType,String visitMode,String referralSource,String priority,String reason,String notes,String status) {
  @Override public String toString(){return "Appointment[redacted]";}
 }
 private final JdbcTemplate jdbc;
 AppointmentController(JdbcTemplate jdbc){this.jdbc=jdbc;}
 private void requireSession(HttpServletRequest request){var s=request.getSession(false);if(s==null||s.getAttribute("SPRING_SECURITY_CONTEXT")==null||request.getHeader("Authorization")!=null)throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);}
 private void audit(UUID actor,String action,UUID id){if(jdbc.update("INSERT INTO audit_logs(id,actor_user_id,action,target_type,target_id,outcome) VALUES (?,?,?,'APPOINTMENT',?,'SUCCESS')",UUID.randomUUID(),actor,action,id)!=1)throw new IllegalStateException("Audit failed");}
 @GetMapping("/departments") @Transactional
 List<Option> departments(@AuthenticationPrincipal AccountPrincipal actor,HttpServletRequest request){requireSession(request);var result=jdbc.query("SELECT id,name FROM departments WHERE active ORDER BY name,id",(r,n)->new Option(r.getObject(1,UUID.class),r.getString(2),null));audit(actor.id(),"APPOINTMENT_OPTIONS_READ",null);return result;}
 @GetMapping("/doctors") @Transactional
 List<Option> doctors(@RequestParam UUID departmentId,@AuthenticationPrincipal AccountPrincipal actor,HttpServletRequest request){requireSession(request);var result=jdbc.query("SELECT DISTINCT s.id,s.display_name FROM staff s JOIN users u ON u.id=s.user_id JOIN departments d ON d.id=? AND d.active WHERE s.active AND s.clinical_authorized AND u.status='ACTIVE' AND (s.department_id=d.id OR EXISTS (SELECT 1 FROM staff_department_assignments a WHERE a.staff_id=s.id AND a.department_id=d.id AND a.ended_at IS NULL)) ORDER BY s.display_name,s.id",(r,n)->new Option(r.getObject(1,UUID.class),r.getString(2),departmentId),departmentId);audit(actor.id(),"APPOINTMENT_OPTIONS_READ",null);return result;}
 @PostMapping @ResponseStatus(HttpStatus.CREATED) @Transactional
 Appointment create(@Valid @RequestBody Booking b,@AuthenticationPrincipal AccountPrincipal actor,HttpServletRequest request){
  requireSession(request);
  var departmentLock=jdbc.query("SELECT active FROM departments WHERE id=? FOR SHARE",(r,n)->r.getBoolean(1),b.departmentId());
  if(departmentLock.isEmpty() || !departmentLock.getFirst())throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid patient, staff or department");
  Integer patient=jdbc.queryForObject("SELECT count(*) FROM patient_registration WHERE id=?",Integer.class,b.patientId());
  Integer staff=jdbc.queryForObject("SELECT count(*) FROM staff s JOIN users u ON u.id=s.user_id JOIN departments d ON d.id=? AND d.active WHERE s.id=? AND s.active AND s.clinical_authorized AND u.status='ACTIVE' AND (s.department_id=d.id OR EXISTS (SELECT 1 FROM staff_department_assignments a WHERE a.staff_id=s.id AND a.department_id=d.id AND a.ended_at IS NULL))",Integer.class,b.departmentId(),b.doctorId());
  if(patient==null||patient!=1||staff==null||staff!=1)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid patient, staff or department");
  UUID id=UUID.randomUUID();jdbc.update("INSERT INTO appointments(id,patient_id,department_id,doctor_staff_id,starts_at,visit_type,visit_mode,referral_source,priority,reason,notes) VALUES (?,?,?,?,?,?,?,?,?,?,?)",id,b.patientId(),b.departmentId(),b.doctorId(),java.sql.Timestamp.from(b.startsAt()),b.visitType().name(),b.visitMode().name(),b.referralSource(),b.priority().name(),b.reason().trim(),b.notes());
  audit(actor.id(),"APPOINTMENT_CREATE",id);return load(id);
 }
 @GetMapping("/{id}") @Transactional
 Appointment read(@PathVariable UUID id,@AuthenticationPrincipal AccountPrincipal actor,HttpServletRequest request){requireSession(request);Appointment result=load(id);audit(actor.id(),"APPOINTMENT_READ",id);return result;}
 private Appointment load(UUID id){var rows=jdbc.query("SELECT id,patient_id,department_id,doctor_staff_id,starts_at,visit_type,visit_mode,referral_source,priority,reason,notes,status FROM appointments WHERE id=?",(r,n)->new Appointment(r.getObject(1,UUID.class),r.getObject(2,UUID.class),r.getObject(3,UUID.class),r.getObject(4,UUID.class),r.getTimestamp(5).toInstant(),r.getString(6),r.getString(7),r.getString(8),r.getString(9),r.getString(10),r.getString(11),r.getString(12)),id);if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND);return rows.get(0);}
 @ExceptionHandler({org.springframework.web.bind.MethodArgumentNotValidException.class,org.springframework.http.converter.HttpMessageNotReadableException.class}) @ResponseStatus(HttpStatus.BAD_REQUEST) void invalid(){}
 @ExceptionHandler(org.springframework.dao.DuplicateKeyException.class) @ResponseStatus(HttpStatus.CONFLICT) void duplicate(){}
 @ExceptionHandler(org.springframework.dao.DataAccessException.class) @ResponseStatus(HttpStatus.INTERNAL_SERVER_ERROR) void databaseFailure(){}
}
