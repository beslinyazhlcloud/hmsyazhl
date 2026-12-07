package com.careflow.hms.identity;
import java.util.*;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
public record AccountPrincipal(UUID id, String username, String passwordHash, AccountStatus status, Collection<? extends GrantedAuthority> authorities) implements UserDetails {
 public String getUsername(){return username;} public String getPassword(){return passwordHash;}
 public Collection<? extends GrantedAuthority> getAuthorities(){return authorities;}
 public boolean isEnabled(){return status == AccountStatus.ACTIVE;}
 public boolean isAccountNonLocked(){return status != AccountStatus.LOCKED;}
 @Override public String toString(){return "AccountPrincipal[id="+id+", username="+username+"]";}
}
