package com.careflow.hms.identity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.containsString;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest @AutoConfigureMockMvc @Transactional
@EnabledIfSystemProperty(named="migration.test",matches="true")
class DatabaseAuthenticationTest {
 @Autowired org.springframework.context.ApplicationContext context; @Autowired org.springframework.core.env.Environment environment; @Autowired BootstrapService bootstrap; @Autowired jakarta.persistence.EntityManager entityManager; @Autowired JdbcTemplate jdbc; @Autowired PasswordEncoder encoder; @Autowired MockMvc mvc;
 @Autowired org.springframework.transaction.PlatformTransactionManager transactionManager;
 private String auth(String username,String password){return "Basic "+Base64.getEncoder().encodeToString((username+":"+password).getBytes(StandardCharsets.UTF_8));}
 @Test void patientPermissionsComeOnlyFromExplicitDatabaseRoleGrants() throws Exception {
  org.junit.jupiter.api.Assertions.assertEquals("hms_security_test",jdbc.queryForObject("select current_database()",String.class));
  org.junit.jupiter.api.Assertions.assertEquals("hms_test_user",jdbc.queryForObject("select current_user",String.class));
  UUID user=UUID.randomUUID(),role=UUID.randomUUID(); String username="patient_test_"+user.toString().replace("-",""); String password="test-only-password";
  jdbc.update("insert into users(id,username,password_hash,status) values (?,?,?,'ACTIVE')",user,username,encoder.encode(password));
  jdbc.update("insert into roles(id,name) values (?,?)",role,"PATIENT_TEST_"+role); jdbc.update("insert into user_roles values (?,?)",user,role);
  String basic=auth(username,password);
  mvc.perform(get("/api/v1/patients").header("Authorization",basic)).andExpect(status().isForbidden());
  UUID read=permission("patients.read"),create=permission("patients.create");
  jdbc.update("insert into role_permissions(role_id,permission_id) values (?,?)",role,read); entityManager.clear();
  mvc.perform(get("/api/v1/patients").header("Authorization",basic)).andExpect(status().isOk());
  var csrf=mvc.perform(get("/api/v1/auth/csrf")).andExpect(status().isOk()).andReturn();
  var body=new com.fasterxml.jackson.databind.ObjectMapper().readTree(csrf.getResponse().getContentAsString());
  var session=(org.springframework.mock.web.MockHttpSession)csrf.getRequest().getSession(false);
  mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/v1/patients").session(session).header("Authorization",basic).header(body.get("headerName").asText(),body.get("token").asText()).contentType("application/json").content("{\"fullName\":\"Synthetic Example\"}")).andExpect(status().isForbidden());
  jdbc.update("insert into role_permissions(role_id,permission_id) values (?,?)",role,create); entityManager.clear();
  mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/v1/patients").session(session).header("Authorization",basic).header(body.get("headerName").asText(),body.get("token").asText()).contentType("application/json").content("{\"fullName\":\"Synthetic Example\"}")).andExpect(status().isCreated());
  mvc.perform(get("/api/v1/patients").header("Authorization",basic).param("query","Synthetic Example")).andExpect(status().isOk()).andExpect(jsonPath("$[0].fullName").value("Synthetic Example"));
  mvc.perform(get("/api/v1/appointments").header("Authorization",basic)).andExpect(status().isForbidden());
 }
 private UUID permission(String name) {
  List<UUID> existing=jdbc.query("select id from permissions where name=?",(rs,row)->rs.getObject(1,UUID.class),name);
  if(!existing.isEmpty())return existing.get(0);
  UUID id=UUID.randomUUID();jdbc.update("insert into permissions(id,name) values (?,?)",id,name);return id;
 }
 @Test void databaseAuthenticationHonoursAccountStatusAndPermissions() throws Exception {
  if(!"hms_security_test".equals(jdbc.queryForObject("select current_database()",String.class))) throw new IllegalStateException("Wrong database");
  UUID user=UUID.randomUUID(),role=UUID.randomUUID(),permission=UUID.randomUUID(); String username="test_"+user.toString().replace("-","");
  String password="test-only-password"; String hash=encoder.encode(password);
  jdbc.update("insert into users(id,username,password_hash,status) values (?,?,?,'ACTIVE')",user,username,hash);
  jdbc.update("insert into roles(id,name) values (?,?)",role,"ROLE_TEST_"+role);
  jdbc.update("insert into permissions(id,name) values (?,?)",permission,"TEST_"+permission);
  jdbc.update("insert into user_roles values (?,?)",user,role);jdbc.update("insert into role_permissions values (?,?)",role,permission);
  mvc.perform(get("/api/v1/auth/me")).andExpect(status().isUnauthorized());
  mvc.perform(get("/api/v1/auth/me").header("Authorization",auth(username,password))).andExpect(status().isOk())
   .andExpect(jsonPath("$.username").value(username)).andExpect(jsonPath("$.roles[0]").value("ROLE_TEST_"+role))
   .andExpect(jsonPath("$.permissions[0]").value("TEST_"+permission)).andExpect(content().string(not(containsString(hash))));
  mvc.perform(get("/api/v1/auth/me").header("Authorization",auth(username,"wrong"))).andExpect(status().isUnauthorized());
  mvc.perform(get("/api/v1/auth/me").header("Authorization",auth("unknown_"+user,password))).andExpect(status().isUnauthorized());
  mvc.perform(get("/api/v1/patients").header("Authorization",auth(username,password))).andExpect(status().isForbidden());
  for(String status:List.of("INACTIVE","SUSPENDED","LOCKED")){
   jdbc.update("update users set status=? where id=?",status,user); entityManager.clear();
   mvc.perform(get("/api/v1/auth/me").header("Authorization",auth(username,password))).andExpect(status().isUnauthorized());
  }
 }
 @Test void bootstrapCreatesOnlyOnceWithoutChangingPassword() throws Exception {
  if(!"hms_security_test".equals(jdbc.queryForObject("select current_database()",String.class))) throw new IllegalStateException("Wrong database");
  Integer admins=jdbc.queryForObject("select count(*) from users u join user_roles ur on ur.user_id=u.id join roles r on r.id=ur.role_id where r.name='SUPER_ADMIN' ",Integer.class);
  org.junit.jupiter.api.Assumptions.assumeTrue(admins != null && admins == 0, "Test requires no active super administrator");
  if(jdbc.queryForObject("select count(*) from roles where name='SUPER_ADMIN'",Integer.class)==0) jdbc.update("insert into roles(id,name) values (?, 'SUPER_ADMIN')",UUID.randomUUID());
  String name="bootstrap_"+UUID.randomUUID().toString().replace("-","");
  bootstrap.bootstrap(name,"first-test-password"); entityManager.flush(); entityManager.clear();
  String before=jdbc.queryForObject("select password_hash from users where username=?",String.class,name);
  org.junit.jupiter.api.Assertions.assertTrue(encoder.matches("first-test-password",before));
  bootstrap.bootstrap(name,"another-test-password"); entityManager.flush();
  String after=jdbc.queryForObject("select password_hash from users where username=?",String.class,name);
  org.junit.jupiter.api.Assertions.assertEquals(before,after);
  mvc.perform(get("/api/v1/auth/me").header("Authorization",auth(name,"first-test-password"))).andExpect(status().isOk()).andExpect(jsonPath("$.roles[0]").value("SUPER_ADMIN"));
 }

 @Test void activeConfigurationHasOnlyDatabaseUserServiceAndFlywayDisabled(){
  var services=context.getBeansOfType(org.springframework.security.core.userdetails.UserDetailsService.class);
  org.junit.jupiter.api.Assertions.assertEquals(1,services.size());
  org.junit.jupiter.api.Assertions.assertTrue(services.values().iterator().next() instanceof DatabaseUserDetailsService);
  org.junit.jupiter.api.Assertions.assertTrue(context.getBeansOfType(org.springframework.security.provisioning.InMemoryUserDetailsManager.class).isEmpty());
  var conditions=org.springframework.boot.autoconfigure.condition.ConditionEvaluationReport.get(context.getAutowireCapableBeanFactory() instanceof org.springframework.beans.factory.config.ConfigurableListableBeanFactory factory ? factory : null);
  var autoConfig=conditions.getConditionAndOutcomesBySource().get("org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration");
  org.junit.jupiter.api.Assertions.assertNotNull(autoConfig);
  org.junit.jupiter.api.Assertions.assertFalse(autoConfig.isFullMatch(), "Generated development user auto-configuration must back off");
  org.junit.jupiter.api.Assertions.assertFalse(context.containsBean("bootstrapRunner"));
  org.junit.jupiter.api.Assertions.assertEquals("false",environment.getProperty("spring.flyway.enabled"));
 }

 @Test @org.springframework.transaction.annotation.Transactional(propagation=org.springframework.transaction.annotation.Propagation.NOT_SUPPORTED)
 void bootstrapTransactionRollsBackAfterFailure(){
  org.junit.jupiter.api.Assertions.assertEquals("hms_security_test",jdbc.queryForObject("select current_database()",String.class));
  org.junit.jupiter.api.Assertions.assertEquals("hms_test_user",jdbc.queryForObject("select current_user",String.class));
  org.junit.jupiter.api.Assertions.assertEquals(0,jdbc.queryForObject("select count(*) from users u join user_roles ur on u.id=ur.user_id join roles r on r.id=ur.role_id where r.name='SUPER_ADMIN'",Integer.class));
  String name="rollback_"+UUID.randomUUID().toString().replace("-","");
  var tx=new org.springframework.transaction.support.TransactionTemplate(transactionManager);
  org.junit.jupiter.api.Assertions.assertThrows(IllegalStateException.class,()->tx.executeWithoutResult(status->{
   if(jdbc.queryForObject("select count(*) from roles where name='SUPER_ADMIN'",Integer.class)==0) jdbc.update("insert into roles(id,name) values (?, 'SUPER_ADMIN')",UUID.randomUUID());
   bootstrap.bootstrap(name,"rollback-test-password");
   entityManager.flush();
   org.junit.jupiter.api.Assertions.assertEquals(1,jdbc.queryForObject("select count(*) from users where username=?",Integer.class,name));
   throw new IllegalStateException("Injected failure after bootstrap persistence");
  }));
  org.junit.jupiter.api.Assertions.assertEquals(0,jdbc.queryForObject("select count(*) from users where username=?",Integer.class,name));
 }

}
