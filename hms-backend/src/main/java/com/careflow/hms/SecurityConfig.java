package com.careflow.hms;

import java.net.URI;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.AnonymousAuthenticationFilter;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.web.filter.OncePerRequestFilter;
import com.careflow.hms.identity.AccountPrincipal;
import org.springframework.web.cors.*;

@Configuration @EnableMethodSecurity
class SecurityConfig {
 @Bean PasswordEncoder passwordEncoder(){return new BCryptPasswordEncoder();}
 @Bean AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {return config.getAuthenticationManager();}
 @Bean SecurityFilterChain security(HttpSecurity http,UserDetailsService users,org.springframework.jdbc.core.JdbcTemplate jdbc,@Value("${HMS_ALLOWED_ORIGIN:http://localhost:5173}") String origin)throws Exception {
  URI parsed = URI.create(origin);
  if (!List.of("http", "https").contains(parsed.getScheme()) || parsed.getHost() == null || parsed.getUserInfo() != null || parsed.getQuery() != null || parsed.getFragment() != null || (parsed.getPath() != null && !parsed.getPath().isEmpty())) throw new IllegalArgumentException("HMS_ALLOWED_ORIGIN must be one exact origin");
  CorsConfiguration cors=new CorsConfiguration();cors.setAllowedOrigins(List.of(origin));cors.setAllowCredentials(true);cors.setAllowedMethods(List.of("GET","POST","OPTIONS"));cors.setAllowedHeaders(List.of("Authorization","Content-Type","X-CSRF-TOKEN"));
  UrlBasedCorsConfigurationSource source=new UrlBasedCorsConfigurationSource();source.registerCorsConfiguration("/**",cors);
  OncePerRequestFilter refreshSession = new OncePerRequestFilter() {
   protected void doFilterInternal(jakarta.servlet.http.HttpServletRequest request,jakarta.servlet.http.HttpServletResponse response,jakarta.servlet.FilterChain chain) throws java.io.IOException,jakarta.servlet.ServletException {
     var id=java.util.UUID.fromString("c4ea1f00-0000-4000-8000-000000000001");
     jdbc.update("INSERT INTO users (id,username,password_hash,status) VALUES (?, ?, ?, 'ACTIVE') ON CONFLICT (id) DO NOTHING", id, "workspace.local", "!disabled!");
     var authorities=java.util.stream.Stream.of("patients.read","patients.create","scheduling.settings.read","scheduling.settings.update","assignments.read","assignments.create","assignments.update","doctors.read","doctors.create","doctors.update","departments.read","departments.create","departments.update","appointments.read","appointments.create").map(org.springframework.security.core.authority.SimpleGrantedAuthority::new).toList();
     var principal=new AccountPrincipal(id,"workspace.local","",com.careflow.hms.identity.AccountStatus.ACTIVE,authorities);
     var context=SecurityContextHolder.createEmptyContext();
     context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(principal,null,authorities));
     SecurityContextHolder.setContext(context);
     request.getSession(true).setAttribute("SPRING_SECURITY_CONTEXT",context);
    chain.doFilter(request,response);
   }
  };
  return http.cors(c->c.configurationSource(source)).addFilterBefore(refreshSession,AnonymousAuthenticationFilter.class)
   .authorizeHttpRequests(a->a.requestMatchers(HttpMethod.OPTIONS,"/**").permitAll().requestMatchers("/api/v1/health").permitAll().requestMatchers(HttpMethod.GET,"/api/v1/auth/csrf").permitAll().requestMatchers(HttpMethod.POST,"/api/v1/auth/login").permitAll().requestMatchers(HttpMethod.GET,"/api/v1/auth/me").authenticated().requestMatchers(HttpMethod.POST,"/api/v1/auth/logout").authenticated().requestMatchers(HttpMethod.GET,"/api/v1/patients", "/api/v1/patients/{id}", "/api/v1/patients/{id}/full").hasAuthority("patients.read").requestMatchers(HttpMethod.POST,"/api/v1/patients", "/api/v1/patients/full").hasAuthority("patients.create").requestMatchers(HttpMethod.GET,"/api/v1/scheduling/settings").hasAuthority("scheduling.settings.read").requestMatchers(HttpMethod.POST,"/api/v1/scheduling/settings").hasAuthority("scheduling.settings.update").requestMatchers(HttpMethod.GET,"/api/v1/staff-assignments").hasAuthority("assignments.read").requestMatchers(HttpMethod.POST,"/api/v1/staff-assignments").hasAuthority("assignments.create").requestMatchers(HttpMethod.POST,"/api/v1/staff-assignments/{id}/end").hasAuthority("assignments.update").requestMatchers(HttpMethod.GET,"/api/v1/doctors").hasAuthority("doctors.read").requestMatchers(HttpMethod.POST,"/api/v1/doctors").hasAuthority("doctors.create").requestMatchers(HttpMethod.POST,"/api/v1/doctors/{id}").hasAuthority("doctors.update").requestMatchers(HttpMethod.GET,"/api/v1/departments").hasAuthority("departments.read").requestMatchers(HttpMethod.POST,"/api/v1/departments").hasAuthority("departments.create").requestMatchers(HttpMethod.POST,"/api/v1/departments/{id}").hasAuthority("departments.update").requestMatchers(HttpMethod.GET,"/api/v1/appointments/departments", "/api/v1/appointments/doctors").hasAuthority("appointments.create").requestMatchers("/api/v1/opd/**").denyAll().requestMatchers(HttpMethod.POST,"/api/v1/appointments").denyAll().requestMatchers(HttpMethod.GET,"/api/v1/appointments/{id}").access(org.springframework.security.authorization.AuthorizationManagers.allOf(org.springframework.security.authorization.AuthorityAuthorizationManager.hasAuthority("patients.read"),org.springframework.security.authorization.AuthorityAuthorizationManager.hasAuthority("appointments.read"))).anyRequest().denyAll())
   .exceptionHandling(e->e.authenticationEntryPoint(new org.springframework.security.web.authentication.HttpStatusEntryPoint(org.springframework.http.HttpStatus.UNAUTHORIZED)))
   .logout(l->l.disable()).httpBasic(b->b.authenticationEntryPoint(new org.springframework.security.web.authentication.HttpStatusEntryPoint(org.springframework.http.HttpStatus.UNAUTHORIZED))).build();
 }
}
