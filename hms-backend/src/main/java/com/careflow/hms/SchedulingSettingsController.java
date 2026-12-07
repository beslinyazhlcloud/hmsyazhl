package com.careflow.hms;

import com.careflow.hms.identity.AccountPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.ZoneId;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/scheduling/settings")
class SchedulingSettingsController {
 record Settings(String timezone,long version) {}
 record Input(@NotBlank @Size(max=80) String timezone,@NotNull Long version) {}
 private final JdbcTemplate jdbc;
 SchedulingSettingsController(JdbcTemplate jdbc){this.jdbc=jdbc;}
 private void session(HttpServletRequest request){var s=request.getSession(false);if(s==null||s.getAttribute("SPRING_SECURITY_CONTEXT")==null||request.getHeader("Authorization")!=null)throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);}
 private void audit(UUID actor,String action){jdbc.update("INSERT INTO audit_logs(id,actor_user_id,action,target_type,outcome) VALUES (?, ?, ?, 'SCHEDULING_SETTINGS', 'SUCCESS')",UUID.randomUUID(),actor,action);}
 private Settings load(boolean lock){var rows=jdbc.query("SELECT timezone,version FROM hospital_scheduling_settings WHERE singleton"+(lock?" FOR UPDATE":""),(r,n)->new Settings(r.getString(1),r.getLong(2)));if(rows.size()!=1)throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);return rows.getFirst();}
 @GetMapping @Transactional
 Settings read(@AuthenticationPrincipal AccountPrincipal actor,HttpServletRequest request){session(request);var settings=load(false);audit(actor.id(),"SCHEDULING_SETTINGS_READ");return settings;}
 @PostMapping @Transactional
 Settings update(@Valid @RequestBody Input input,@AuthenticationPrincipal AccountPrincipal actor,HttpServletRequest request){
  session(request);if(!ZoneId.getAvailableZoneIds().contains(input.timezone()))throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid IANA timezone");
  var settings=load(true);if(settings.version()!=input.version())throw new ResponseStatusException(HttpStatus.CONFLICT,"Settings changed");
  if(!settings.timezone().equals(input.timezone()) && Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM appointments WHERE status='SCHEDULED' AND starts_at>now())",Boolean.class)))throw new ResponseStatusException(HttpStatus.CONFLICT,"Future appointments exist");
  jdbc.update("UPDATE hospital_scheduling_settings SET timezone=?,version=version+1 WHERE singleton",input.timezone());audit(actor.id(),"SCHEDULING_SETTINGS_UPDATE");return load(false);
 }
 @ExceptionHandler({org.springframework.web.bind.MethodArgumentNotValidException.class,org.springframework.http.converter.HttpMessageNotReadableException.class}) @ResponseStatus(HttpStatus.BAD_REQUEST) void invalid(){}
}
