package com.careflow.hms.identity;
import java.util.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/v1/auth")
public class CurrentUserController {
 private final org.springframework.jdbc.core.JdbcTemplate jdbc;
 public CurrentUserController(org.springframework.jdbc.core.JdbcTemplate jdbc){this.jdbc=jdbc;}
 public record CurrentUser(UUID id,String username,String displayName,AccountStatus status,List<String> roles,List<String> permissions) {}
 @GetMapping("/me") public CurrentUser me(Authentication authentication){
  AccountPrincipal p=(AccountPrincipal) authentication.getPrincipal();
  List<String> roles=p.authorities().stream().map(a->a.getAuthority()).filter(a->a.startsWith("ROLE_")).map(a->a.substring(5)).sorted().toList();
  List<String> permissions=p.authorities().stream().map(a->a.getAuthority()).filter(a->!a.startsWith("ROLE_")).sorted().toList();
  List<String> names=jdbc.query("select display_name from staff where user_id=? and active=true", (rs, row)->rs.getString(1), p.id());
  return new CurrentUser(p.id(),p.username(),names.isEmpty()?null:names.get(0),p.status(),roles,permissions);
 }
}
