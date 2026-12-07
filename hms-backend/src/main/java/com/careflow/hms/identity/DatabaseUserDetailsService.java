package com.careflow.hms.identity;
import java.util.*;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
@Service
public class DatabaseUserDetailsService implements UserDetailsService {
 private final AccountRepository accounts;
 public DatabaseUserDetailsService(AccountRepository accounts){this.accounts=accounts;}
 @Override @Transactional(readOnly=true) public UserDetails loadUserByUsername(String username) {
  Account account=accounts.findForAuthentication(username).orElseThrow(()->new UsernameNotFoundException("Invalid credentials"));
  Set<SimpleGrantedAuthority> authorities=new HashSet<>();
  account.roles().forEach(role->{authorities.add(new SimpleGrantedAuthority("ROLE_"+role.name()));role.permissions().forEach(p->authorities.add(new SimpleGrantedAuthority(p.name())));});
  return new AccountPrincipal(account.id(),account.username(),account.passwordHash(),account.status(),Set.copyOf(authorities));
 }
}

