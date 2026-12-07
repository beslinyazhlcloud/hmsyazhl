package com.careflow.hms;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import java.util.UUID;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest @AutoConfigureMockMvc @Transactional
@EnabledIfSystemProperty(named="migration.test",matches="true")
class FullPatientApiDatabaseTest {
 @Autowired JdbcTemplate jdbc; @Autowired MockMvc mvc; @Autowired ObjectMapper json; @Autowired PasswordEncoder encoder;
 @Autowired jakarta.persistence.EntityManager em;
 private record Token(MockHttpSession session,String header,String value) {}
 private Token csrf(MockHttpSession session) throws Exception {
  var result=mvc.perform(get("/api/v1/auth/csrf").session(session)).andExpect(status().isOk()).andReturn();
  var body=json.readTree(result.getResponse().getContentAsString());
  return new Token((MockHttpSession)result.getRequest().getSession(),body.get("headerName").asText(),body.get("token").asText());
 }
 @Test void createReadValidationPermissionsAndAudit() throws Exception {
  assertEquals("hms_security_test",jdbc.queryForObject("select current_database()",String.class));
  assertEquals("hms_test_user",jdbc.queryForObject("select current_user",String.class));
  assertEquals(5433,jdbc.queryForObject("select inet_server_port()",Integer.class));
  UUID user=UUID.randomUUID(), role=UUID.randomUUID(); String username="synthetic_"+user;
  jdbc.update("insert into users(id,username,password_hash,status) values (?,?,?,'ACTIVE')",user,username,encoder.encode("synthetic-password"));
  jdbc.update("insert into roles(id,name) values (?,?)",role,"TEST_"+role); jdbc.update("insert into user_roles values (?,?)",user,role);
  Token token=csrf(new MockHttpSession());
  mvc.perform(post("/api/v1/auth/login").session(token.session()).header(token.header(),token.value()).contentType("application/json").content(json.writeValueAsString(java.util.Map.of("username",username,"password","synthetic-password")))).andExpect(status().isNoContent());
  token=csrf(token.session());
  String payload="""
  {"firstName":"Synthetic","middleName":"Middle","lastName":"Example","estimatedAge":25,"gender":"Other","bloodGroup":"O+","maritalStatus":"Single","occupation":"Test","preferredLanguage":"Tamil","mobile":"0000000000","alternateMobile":"1111111111","email":"test@example.invalid","addressLine1":"Test 1","addressLine2":"Test 2","village":"Village","city":"City","district":"District","state":"State","postalCode":"123456","country":"India","patientCategory":"General","referralSource":"Walk-in","identityType":"Other","identityName":"Synthetic","identityLastFour":"1234","identityNotes":"Test","reminders":true,"smsNotifications":true,"emailNotifications":true,"healthTips":true,"festivalGreetings":true,"emergencyContacts":[{"name":"Contact","relationship":"Other","mobile":"2222222222","alternateMobile":"3333333333","address":"Test address"}],"reportedHistory":{"allergyStatus":"REPORTED","allergies":["Synthetic allergy"],"conditions":"Test condition","medications":"Test medication","surgeries":"Test surgery","assistance":"Test assistance","notes":"Test note"},"initialDepartment":"General Medicine","visitReason":"Test visit"}
  """;
  mvc.perform(post("/api/v1/patients/full").session(token.session()).header(token.header(),token.value()).contentType("application/json").content(payload)).andExpect(status().isForbidden());
  mvc.perform(post("/api/v1/appointments").session(token.session()).header(token.header(),token.value()).contentType("application/json").content("{}")).andExpect(status().isForbidden());
  mvc.perform(get("/api/v1/appointments/{id}",UUID.randomUUID()).session(token.session())).andExpect(status().isForbidden());
  for(String name:java.util.List.of("patients.read","patients.create","appointments.create","appointments.read")) {
   var ids=jdbc.query("select id from permissions where name=?",(r,n)->r.getObject(1,UUID.class),name); UUID id;
   if(ids.isEmpty()){id=UUID.randomUUID();jdbc.update("insert into permissions(id,name) values (?,?)",id,name);}else id=ids.get(0);
   jdbc.update("insert into role_permissions(role_id,permission_id) values (?,?)",role,id);
  }
  em.clear();
  mvc.perform(post("/api/v1/patients/full").session(token.session()).contentType("application/json").content(payload)).andExpect(status().isForbidden());
  mvc.perform(post("/api/v1/patients/full").session(token.session()).header(token.header(),token.value()).contentType("application/json").content("{}" )).andExpect(status().isBadRequest());
  var created=mvc.perform(post("/api/v1/patients/full").session(token.session()).header(token.header(),token.value()).contentType("application/json").content(payload)).andExpect(status().isCreated()).andReturn();
  UUID patient=UUID.fromString(json.readValue(created.getResponse().getContentAsString(),String.class));
  var read=mvc.perform(get("/api/v1/patients/{id}/full",patient).session(token.session())).andExpect(status().isOk()).andReturn();
  String basic="Basic "+java.util.Base64.getEncoder().encodeToString((username+":synthetic-password").getBytes(java.nio.charset.StandardCharsets.UTF_8));
  mvc.perform(get("/api/v1/patients/{id}/full",patient).session(token.session()).header("Authorization",basic)).andExpect(status().isUnauthorized());
  var actual=json.readTree(read.getResponse().getContentAsString()).get("registration"); var expected=json.readTree(payload);
  expected.fieldNames().forEachRemaining(k->assertEquals(expected.get(k),actual.get(k),k));
  assertEquals(2,jdbc.queryForObject("select count(*) from audit_logs where actor_user_id=? and target_id=? and action in ('PATIENT_CREATE','PATIENT_READ')",Integer.class,user,patient));
  assertEquals(0,jdbc.queryForObject("select count(*) from audit_logs where target_id=? and metadata::text like '%Synthetic%'",Integer.class,patient));
  UUID readPermission=jdbc.queryForObject("select id from permissions where name='patients.read'",UUID.class);
  jdbc.update("delete from role_permissions where role_id=? and permission_id=?",role,readPermission);em.clear();
  mvc.perform(post("/api/v1/appointments").session(token.session()).header(token.header(),token.value()).contentType("application/json").content("{}")).andExpect(status().isForbidden());
  mvc.perform(get("/api/v1/appointments/{id}",UUID.randomUUID()).session(token.session())).andExpect(status().isForbidden());
  jdbc.update("insert into role_permissions(role_id,permission_id) values (?,?)",role,readPermission);em.clear();
  UUID createPermission=jdbc.queryForObject("select id from permissions where name='appointments.create'",UUID.class);
  jdbc.update("delete from role_permissions where role_id=? and permission_id=?",role,createPermission);em.clear();
  mvc.perform(post("/api/v1/appointments").session(token.session()).header(token.header(),token.value()).contentType("application/json").content("{}")).andExpect(status().isForbidden());
  jdbc.update("insert into role_permissions(role_id,permission_id) values (?,?)",role,createPermission);em.clear();
  mvc.perform(get("/api/v1/appointments").session(token.session())).andExpect(status().isForbidden());
  UUID department=UUID.randomUUID(), staff=UUID.randomUUID();
  jdbc.update("insert into departments(id,name,active) values (?,?,true)",department,"Synthetic department "+department);
  jdbc.update("insert into staff(id,user_id,department_id,display_name,profession,clinical_authorized,active) values (?,?,?,?,?,true,true)",staff,user,department,"Synthetic staff","Nurse");
  mvc.perform(get("/api/v1/patients").session(token.session()).param("query","Synthetic Middle Example")).andExpect(status().isOk()).andExpect(jsonPath("$[0].id").value(patient.toString()));
  mvc.perform(get("/api/v1/appointments/departments").session(token.session())).andExpect(status().isOk());
  mvc.perform(get("/api/v1/appointments/doctors").param("departmentId",department.toString()).session(token.session())).andExpect(status().isOk()).andExpect(jsonPath("$[0].id").value(staff.toString()));
  var booking=new java.util.HashMap<String,Object>();booking.put("patientId",patient);booking.put("departmentId",department);booking.put("doctorId",staff);booking.put("startsAt",java.time.Instant.now().plusSeconds(3600));booking.put("visitType","NEW");booking.put("visitMode","SCHEDULED");booking.put("priority","ROUTINE");booking.put("reason","Synthetic reason");
  mvc.perform(post("/api/v1/appointments").session(token.session()).contentType("application/json").content(json.writeValueAsString(booking))).andExpect(status().isForbidden());
  // Booking remains denied even to an explicitly authorized user until schedule validation exists.
  mvc.perform(post("/api/v1/appointments").session(token.session()).header(token.header(),token.value()).contentType("application/json").content(json.writeValueAsString(booking))).andExpect(status().isForbidden());
  assertEquals(0,jdbc.queryForObject("select count(*) from appointments where patient_id=?",Integer.class,patient));
 }
 @Test @Transactional(propagation=org.springframework.transaction.annotation.Propagation.NOT_SUPPORTED)
 void linkedWriteFailureRollsBackEntireRegistration() throws Exception {
  assertEquals("hms_security_test",jdbc.queryForObject("select current_database()",String.class));
  assertEquals("hms_test_user",jdbc.queryForObject("select current_user",String.class));
  assertEquals(5433,jdbc.queryForObject("select inet_server_port()",Integer.class));
  UUID user=UUID.randomUUID(),role=UUID.randomUUID(); String username="rollback_"+user, marker="rollback-patient-"+UUID.randomUUID(); UUID[] createdPermission={null};
  try {
   jdbc.update("insert into users(id,username,password_hash,status) values (?,?,?,'ACTIVE')",user,username,encoder.encode("synthetic-password"));
   jdbc.update("insert into roles(id,name) values (?,?)",role,"TEST_"+role); jdbc.update("insert into user_roles values (?,?)",user,role);
   var ids=jdbc.query("select id from permissions where name='patients.create'",(r,n)->r.getObject(1,UUID.class));
   if(ids.isEmpty()){createdPermission[0]=UUID.randomUUID();jdbc.update("insert into permissions(id,name) values (?,'patients.create')",createdPermission[0]);ids=java.util.List.of(createdPermission[0]);}
   jdbc.update("insert into role_permissions(role_id,permission_id) values (?,?)",role,ids.get(0));
   Token token=csrf(new MockHttpSession());
   mvc.perform(post("/api/v1/auth/login").session(token.session()).header(token.header(),token.value()).contentType("application/json").content(json.writeValueAsString(java.util.Map.of("username",username,"password","synthetic-password")))).andExpect(status().isNoContent());
   token=csrf(token.session());
   String payload=json.writeValueAsString(java.util.Map.of("firstName",marker,"estimatedAge",20,"gender","Other","emergencyContacts",java.util.List.of(),"reportedHistory",java.util.Map.of("allergyStatus","UNKNOWN","allergies",java.util.List.of(),"conditions","invalid\u0000text")));
   Token finalToken=token;
   mvc.perform(post("/api/v1/patients/full").session(finalToken.session()).header(finalToken.header(),finalToken.value()).contentType("application/json").content(payload)).andExpect(status().isInternalServerError());
   assertEquals(0,jdbc.queryForObject("select count(*) from patient_registration where full_name=?",Integer.class,marker));
   assertEquals(0,jdbc.queryForObject("select count(*) from audit_logs where actor_user_id=? and action='PATIENT_CREATE'",Integer.class,user));
  } finally {
   jdbc.update("delete from audit_logs where actor_user_id=?",user); jdbc.update("delete from role_permissions where role_id=?",role);
   jdbc.update("delete from user_roles where user_id=? and role_id=?",user,role); jdbc.update("delete from roles where id=?",role); jdbc.update("delete from users where id=?",user);
   if(createdPermission[0]!=null)jdbc.update("delete from permissions where id=?",createdPermission[0]);
  }
 }
}
