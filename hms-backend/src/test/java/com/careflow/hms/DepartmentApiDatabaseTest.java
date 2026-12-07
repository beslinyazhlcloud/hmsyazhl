package com.careflow.hms;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest @AutoConfigureMockMvc @Transactional
@EnabledIfSystemProperty(named="migration.test",matches="true")
class DepartmentApiDatabaseTest {
 @Autowired JdbcTemplate jdbc; @Autowired MockMvc mvc; @Autowired ObjectMapper json; @Autowired PasswordEncoder encoder;
 @Autowired jakarta.persistence.EntityManager em;
 @Test void departmentPermissionsValidationAuditAndAppointmentProtection() throws Exception {
  assertEquals("hms_security_test",jdbc.queryForObject("select current_database()",String.class));
  assertEquals("hms_test_user",jdbc.queryForObject("select current_user",String.class));
  assertEquals(5433,jdbc.queryForObject("select inet_server_port()",Integer.class));
  UUID user=UUID.randomUUID(),role=UUID.randomUUID();String username="synthetic_"+user;
  jdbc.update("insert into users(id,username,password_hash,status) values (?,?,?,'ACTIVE')",user,username,encoder.encode("synthetic-password"));
  jdbc.update("insert into roles(id,name) values (?,?)",role,"TEST_"+role);jdbc.update("insert into user_roles values (?,?)",user,role);
  var session=new MockHttpSession();var tokenResult=mvc.perform(get("/api/v1/auth/csrf").session(session)).andExpect(status().isOk()).andReturn();
  var token=json.readTree(tokenResult.getResponse().getContentAsString());String header=token.get("headerName").asText(),csrf=token.get("token").asText();
  mvc.perform(post("/api/v1/auth/login").session(session).header(header,csrf).contentType("application/json").content(json.writeValueAsString(Map.of("username",username,"password","synthetic-password")))).andExpect(status().isNoContent());
  tokenResult=mvc.perform(get("/api/v1/auth/csrf").session(session)).andReturn();token=json.readTree(tokenResult.getResponse().getContentAsString());header=token.get("headerName").asText();csrf=token.get("token").asText();
  mvc.perform(get("/api/v1/departments").session(session)).andExpect(status().isForbidden());
  mvc.perform(get("/api/v1/doctors").session(session)).andExpect(status().isForbidden());
  mvc.perform(get("/api/v1/staff-assignments").session(session).param("staffId",UUID.randomUUID().toString())).andExpect(status().isForbidden());
  mvc.perform(get("/api/v1/scheduling/settings").session(session)).andExpect(status().isForbidden());
  mvc.perform(post("/api/v1/doctors").session(session).header(header,csrf).contentType("application/json").content("{}")).andExpect(status().isForbidden());
  mvc.perform(post("/api/v1/departments").session(session).header(header,csrf).contentType("application/json").content("{}")).andExpect(status().isForbidden());
  for(String name:java.util.List.of("departments.read","departments.create","departments.update","doctors.read","doctors.create","doctors.update","assignments.read","assignments.create","assignments.update","scheduling.settings.read","scheduling.settings.update")) {
   var ids=jdbc.query("select id from permissions where name=?",(r,n)->r.getObject(1,UUID.class),name);UUID id;
   if(ids.isEmpty()){id=UUID.randomUUID();jdbc.update("insert into permissions(id,name) values (?,?)",id,name);}else id=ids.getFirst();
   jdbc.update("insert into role_permissions values (?,?)",role,id);
  }
  em.clear();
  var settings=mvc.perform(get("/api/v1/scheduling/settings").session(session)).andExpect(status().isOk()).andExpect(jsonPath("$.timezone").value("Asia/Kolkata")).andReturn();
  long settingsVersion=json.readTree(settings.getResponse().getContentAsString()).get("version").asLong();
  String validSettings=json.writeValueAsString(Map.of("timezone","Asia/Kolkata","version",settingsVersion));
  mvc.perform(post("/api/v1/scheduling/settings").session(session).contentType("application/json").content(validSettings)).andExpect(status().isForbidden());
  mvc.perform(post("/api/v1/scheduling/settings").session(session).header(header,csrf).contentType("application/json").content(json.writeValueAsString(Map.of("timezone","invalid/zone","version",settingsVersion)))).andExpect(status().isBadRequest());
  mvc.perform(post("/api/v1/scheduling/settings").session(session).header(header,csrf).contentType("application/json").content(validSettings)).andExpect(status().isOk()).andExpect(jsonPath("$.version").value(settingsVersion+1));
  mvc.perform(post("/api/v1/scheduling/settings").session(session).header(header,csrf).contentType("application/json").content(validSettings)).andExpect(status().isConflict());
  assertEquals(1,jdbc.queryForObject("select count(*) from audit_logs where actor_user_id=? and action='SCHEDULING_SETTINGS_UPDATE'",Integer.class,user));
  mvc.perform(post("/api/v1/departments").session(session).contentType("application/json").content("{}")).andExpect(status().isForbidden());
  mvc.perform(post("/api/v1/departments").session(session).header(header,csrf).contentType("application/json").content("{}")).andExpect(status().isBadRequest());
  String name="Synthetic dept "+UUID.randomUUID();String input=json.writeValueAsString(Map.of("name",name,"active",true));
  var created=mvc.perform(post("/api/v1/departments").session(session).header(header,csrf).contentType("application/json").content(input)).andExpect(status().isCreated()).andReturn();
  UUID id=UUID.fromString(json.readTree(created.getResponse().getContentAsString()).get("id").asText());
  UUID clinicianUser=UUID.randomUUID();jdbc.update("insert into users(id,username,password_hash,status) values (?,?,?,'ACTIVE')",clinicianUser,"synthetic_"+clinicianUser,encoder.encode("synthetic-password"));
  var doctorPayload=Map.of("userId",clinicianUser,"departmentId",id,"displayName","Synthetic clinician","profession","Doctor");
  mvc.perform(post("/api/v1/doctors").session(session).contentType("application/json").content(json.writeValueAsString(doctorPayload))).andExpect(status().isForbidden());
  var clinician=mvc.perform(post("/api/v1/doctors").session(session).header(header,csrf).contentType("application/json").content(json.writeValueAsString(doctorPayload))).andExpect(status().isCreated()).andReturn();
  var clinicianJson=json.readTree(clinician.getResponse().getContentAsString());UUID clinicianId=UUID.fromString(clinicianJson.get("id").asText());
  UUID secondary=UUID.randomUUID();jdbc.update("insert into departments(id,name,active) values (?,?,true)",secondary,"Secondary "+secondary);
  var assignmentInput=Map.of("staffId",clinicianId,"departmentId",secondary);
  mvc.perform(post("/api/v1/staff-assignments").session(session).contentType("application/json").content(json.writeValueAsString(assignmentInput))).andExpect(status().isForbidden());
  var assignment=mvc.perform(post("/api/v1/staff-assignments").session(session).header(header,csrf).contentType("application/json").content(json.writeValueAsString(assignmentInput))).andExpect(status().isCreated()).andReturn();
  UUID assignmentId=UUID.fromString(json.readTree(assignment.getResponse().getContentAsString()).get("id").asText());
  mvc.perform(get("/api/v1/staff-assignments").session(session).param("staffId",clinicianId.toString())).andExpect(status().isOk()).andExpect(jsonPath("$[0].id").value(assignmentId.toString()));
  UUID assignedPatient=UUID.randomUUID(),assignedAppointment=UUID.randomUUID();
  jdbc.update("insert into patient_registration(id,full_name) values (?,?)",assignedPatient,"Synthetic assignment patient");
  jdbc.update("insert into appointments(id,patient_id,department_id,doctor_staff_id,starts_at,visit_type,visit_mode,priority,reason) values (?,?,?,?,now()+interval '1 day','NEW','SCHEDULED','ROUTINE','Synthetic')",assignedAppointment,assignedPatient,secondary,clinicianId);
  mvc.perform(post("/api/v1/staff-assignments/{id}/end",assignmentId).session(session).header(header,csrf)).andExpect(status().isConflict());
  jdbc.update("delete from appointments where id=?",assignedAppointment);
  mvc.perform(post("/api/v1/staff-assignments/{id}/end",assignmentId).session(session).header(header,csrf)).andExpect(status().isOk()).andExpect(jsonPath("$.endedAt").exists());
  assertEquals(2,jdbc.queryForObject("select count(*) from audit_logs where actor_user_id=? and target_id=? and action in ('STAFF_ASSIGNMENT_CREATE','STAFF_ASSIGNMENT_END')",Integer.class,user,assignmentId));
  var clinicianUpdate=Map.of("departmentId",id,"displayName","Synthetic clinician updated","profession","Doctor","active",true,"version",clinicianJson.get("version").asText());
  mvc.perform(post("/api/v1/doctors/{id}",clinicianId).session(session).header(header,csrf).contentType("application/json").content(json.writeValueAsString(clinicianUpdate))).andExpect(status().isOk()).andExpect(jsonPath("$.displayName").value("Synthetic clinician updated"));
  assertEquals(2,jdbc.queryForObject("select count(*) from audit_logs where actor_user_id=? and target_id=? and action in ('DOCTOR_CREATE','DOCTOR_UPDATE')",Integer.class,user,clinicianId));
  mvc.perform(get("/api/v1/departments").session(session).param("query",name)).andExpect(status().isOk()).andExpect(jsonPath("$[0].id").value(id.toString()));
  String update=json.writeValueAsString(Map.of("name",name,"active",true,"version",0));
  mvc.perform(post("/api/v1/departments/{id}",id).session(session).header(header,csrf).contentType("application/json").content(update)).andExpect(status().isOk()).andExpect(jsonPath("$.version").value(1));
  mvc.perform(post("/api/v1/departments/{id}",id).session(session).header(header,csrf).contentType("application/json").content(update)).andExpect(status().isConflict());
  UUID patient=UUID.randomUUID(),staff=UUID.randomUUID();jdbc.update("insert into patient_registration(id,full_name) values (?,?)",patient,"Synthetic patient");
  jdbc.update("insert into staff(id,user_id,department_id,display_name,profession,clinical_authorized) values (?,?,?,?,?,true)",staff,user,id,"Synthetic staff","Test");
  var doctorList=mvc.perform(get("/api/v1/doctors").session(session).param("query","Synthetic staff")).andExpect(status().isOk()).andExpect(jsonPath("$[0].id").value(staff.toString())).andReturn();
  assertFalse(doctorList.getResponse().getContentAsString().contains("password"));
  assertEquals(1,jdbc.queryForObject("select count(*) from audit_logs where actor_user_id=? and action='DOCTOR_DIRECTORY_READ'",Integer.class,user));
  jdbc.update("insert into appointments(id,patient_id,department_id,doctor_staff_id,starts_at,visit_type,visit_mode,priority,reason) values (?,?,?,?,now()+interval '1 day','NEW','SCHEDULED','ROUTINE','Synthetic')",UUID.randomUUID(),patient,id,staff);
  var staffVersion=json.readTree(doctorList.getResponse().getContentAsString()).get(0).get("version").asText();
  var deactivate=Map.of("departmentId",id,"displayName","Synthetic staff","profession","Test","active",false,"version",staffVersion);
  mvc.perform(post("/api/v1/doctors/{id}",staff).session(session).header(header,csrf).contentType("application/json").content(json.writeValueAsString(deactivate))).andExpect(status().isConflict());
  String inactive=json.writeValueAsString(Map.of("name",name,"active",false,"version",1));
  mvc.perform(post("/api/v1/departments/{id}",id).session(session).header(header,csrf).contentType("application/json").content(inactive)).andExpect(status().isConflict());
  assertEquals(2,jdbc.queryForObject("select count(*) from audit_logs where actor_user_id=? and target_id=? and action in ('DEPARTMENT_CREATE','DEPARTMENT_UPDATE')",Integer.class,user,id));
  assertEquals(0,jdbc.queryForObject("select count(*) from audit_logs where target_id=? and metadata::text like '%Synthetic%'",Integer.class,id));
 }
}
