package com.careflow.hms.identity;

import java.time.Clock;
import java.util.*;
import jakarta.servlet.http.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.*;
import org.springframework.security.core.*;
import org.springframework.security.core.context.*;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.csrf.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
public class SessionController {
 private final AuthenticationManager manager;
 private final JdbcTemplate jdbc;
 private final LoginLimit limit = new LoginLimit(Clock.systemUTC());
 private final HttpSessionSecurityContextRepository contexts = new HttpSessionSecurityContextRepository();
 private final HttpSessionCsrfTokenRepository csrf = new HttpSessionCsrfTokenRepository();
 public SessionController(AuthenticationManager manager, JdbcTemplate jdbc) { this.manager=manager; this.jdbc=jdbc; }
 record Credentials(String username, String password) { @Override public String toString(){return "Credentials[redacted]";} }
 record Token(String token, String headerName) { @Override public String toString(){return "Token[redacted]";} }
 @GetMapping("/csrf") Token token(CsrfToken token, HttpServletResponse response) {
  response.setHeader("Cache-Control", "no-store");
  return new Token(token.getToken(), token.getHeaderName());
 }
 @PostMapping("/login") ResponseEntity<Void> login(@RequestBody Credentials input, HttpServletRequest request, HttpServletResponse response) {
  response.setHeader("Cache-Control", "no-store");
  if (!limit.allow(request.getRemoteAddr())) { audit(null,"LOGIN_FAILURE","DENIED"); return ResponseEntity.status(429).build(); }
  if (input.username()==null || input.username().isBlank() || input.username().length()>100 || input.password()==null || input.password().length()>256) {
   audit(null,"LOGIN_FAILURE","DENIED"); return ResponseEntity.status(401).build();
  }
  try {
   Authentication result=manager.authenticate(UsernamePasswordAuthenticationToken.unauthenticated(input.username().trim(),input.password()));
   AccountPrincipal p=(AccountPrincipal)result.getPrincipal();
   audit(p.id(),"LOGIN_SUCCESS","SUCCESS");
   request.getSession(true); request.changeSessionId();
   csrf.saveToken(null,request,response);
   AccountPrincipal safe=new AccountPrincipal(p.id(),p.username(),"",p.status(),p.authorities());
   SecurityContext context=SecurityContextHolder.createEmptyContext();
   context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(safe,null,safe.authorities()));
   contexts.saveContext(context,request,response);
   return ResponseEntity.noContent().build();
  } catch (AuthenticationException e) {
   audit(null,"LOGIN_FAILURE","DENIED"); return ResponseEntity.status(401).build();
  }
 }
 @PostMapping("/logout") ResponseEntity<Void> logout(Authentication auth,HttpServletRequest request,HttpServletResponse response) {
  UUID id=auth.getPrincipal() instanceof AccountPrincipal p ? p.id() : null;
  try { audit(id,"LOGOUT","SUCCESS"); }
  finally {
   new org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler().logout(request,response,auth);
   Cookie cookie=new Cookie("JSESSIONID", ""); cookie.setMaxAge(0); cookie.setPath(request.getContextPath().isEmpty()?"/":request.getContextPath()); cookie.setHttpOnly(true); cookie.setSecure(request.isSecure()); response.addCookie(cookie);
  }
  response.setHeader("Cache-Control", "no-store"); return ResponseEntity.noContent().build();
 }
 private void audit(UUID actor,String action,String outcome) { jdbc.update("INSERT INTO audit_logs (id,actor_user_id,action,target_type,outcome) VALUES (?,?,?,?,?)",UUID.randomUUID(),actor,action,"AUTHENTICATION",outcome); }
 static final class LoginLimit {
  private static final int MAX_KEYS=10000, MAX_ATTEMPTS=10; private static final long WINDOW=60000;
  private final Clock clock; private final Map<String,long[]> entries=new HashMap<>();
  LoginLimit(Clock clock){this.clock=clock;}
  synchronized boolean allow(String key){long now=clock.millis(); entries.entrySet().removeIf(e->now-e.getValue()[0]>=WINDOW); long[] bucket=entries.get(key); if(bucket==null){if(entries.size()>=MAX_KEYS)return false; bucket=new long[]{now,0};entries.put(key,bucket);} if(bucket[1]>=MAX_ATTEMPTS)return false;bucket[1]++;return true;}
 }
}
