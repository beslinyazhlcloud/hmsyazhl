package com.careflow.hms.identity;

import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Configuration
class BootstrapConfiguration {
 @Bean @ConditionalOnProperty(name="HMS_BOOTSTRAP_ENABLED",havingValue="true")
 ApplicationRunner bootstrapRunner(BootstrapService service, @Value("${HMS_BOOTSTRAP_USERNAME:}") String username, @Value("${HMS_BOOTSTRAP_PASSWORD:}") String password){return args->service.bootstrap(username,password);}
}
@Service
class BootstrapService {
 private final AccountRepository accounts; private final RoleRepository roles; private final PasswordEncoder encoder; private final JdbcTemplate jdbc;
 BootstrapService(AccountRepository accounts,RoleRepository roles,PasswordEncoder encoder,JdbcTemplate jdbc){this.accounts=accounts;this.roles=roles;this.encoder=encoder;this.jdbc=jdbc;}
 @Transactional public void bootstrap(String username,String password){
  if(username==null||username.isBlank()||username.trim().length()>100||password==null||password.length()<12||password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72) throw new IllegalStateException("Invalid bootstrap configuration");
  jdbc.execute("SELECT pg_advisory_xact_lock(718338290)");
  if(accounts.hasSuperAdmin()) return;
  if(accounts.existsByUsernameIgnoreCase(username.trim())) throw new IllegalStateException("Bootstrap username already exists");
  Role role=roles.findByName("SUPER_ADMIN").orElseThrow(()->new IllegalStateException("SUPER_ADMIN role is missing"));
  accounts.save(new Account(UUID.randomUUID(),username.trim(),encoder.encode(password),role));
 }
}
