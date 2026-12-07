package com.careflow.hms;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import java.util.*;
import com.careflow.hms.identity.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.core.userdetails.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.*;
import com.fasterxml.jackson.databind.ObjectMapper;

@WebMvcTest(controllers={SessionController.class,CurrentUserController.class,PatientController.class})
@Import(SecurityConfig.class)
class SessionSecurityTest {
 @Autowired MockMvc mvc;
 @Autowired ObjectMapper json;
 @MockitoBean UserDetailsService users;
 @MockitoBean JdbcTemplate jdbc;
 private final UUID id=UUID.randomUUID();
 @BeforeEach void setup(){
  when(jdbc.update(anyString(),any(),any(),any(),any(),any(),any())).thenReturn(1);
  String hash=new BCryptPasswordEncoder().encode("password");
  for(AccountStatus status:AccountStatus.values()) when(users.loadUserByUsername(status.name())).thenReturn(new AccountPrincipal(id,status.name(),hash,status,List.of(new org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_SUPER_ADMIN"))));
  for(String permission:List.of("patients.read","patients.create")) when(users.loadUserByUsername(permission)).thenReturn(new AccountPrincipal(id,permission,hash,AccountStatus.ACTIVE,List.of(new org.springframework.security.core.authority.SimpleGrantedAuthority(permission))));
  when(users.loadUserByUsername("unknown")).thenThrow(new UsernameNotFoundException("no user"));
  when(jdbc.query(anyString(),any(org.springframework.jdbc.core.RowMapper.class),any(Object[].class))).thenReturn(List.of());
 }
 private record Csrf(MockHttpSession session,String token,String header){}
 private Csrf csrf(MockHttpSession session)throws Exception{
  MvcResult r=mvc.perform(get("/api/v1/auth/csrf").session(session)).andExpect(status().isOk()).andReturn();
  var body=json.readTree(r.getResponse().getContentAsString()); return new Csrf((MockHttpSession)r.getRequest().getSession(),body.get("token").asText(),body.get("headerName").asText());
 }
 private ResultActions login(Csrf c,String user,String password)throws Exception{return mvc.perform(post("/api/v1/auth/login").session(c.session()).header(c.header(),c.token()).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("username",user,"password",password))));}
 @Test void loginRotateAccessLogoutAndDenyPatients()throws Exception{
  Csrf c=csrf(new MockHttpSession()); String old=c.session().getId();
  login(c,"ACTIVE","password").andExpect(status().isNoContent());
  Assertions.assertNotEquals(old,c.session().getId());
  mvc.perform(get("/api/v1/auth/me").session(c.session())).andExpect(status().isOk()).andExpect(jsonPath("$.username").value("ACTIVE"));
  mvc.perform(get("/api/v1/patients").session(c.session())).andExpect(status().isForbidden());
  mvc.perform(post("/api/v1/auth/logout").session(c.session())).andExpect(status().isForbidden());
  Csrf after=csrf(c.session()); mvc.perform(post("/api/v1/auth/logout").session(after.session()).header(after.header(),after.token())).andExpect(status().isNoContent());
  Assertions.assertTrue(after.session().isInvalid());
  verify(jdbc).update(anyString(),any(UUID.class),eq(id),eq("LOGIN_SUCCESS"),eq("AUTHENTICATION"),eq("SUCCESS"));
  verify(jdbc).update(anyString(),any(UUID.class),eq(id),eq("LOGOUT"),eq("AUTHENTICATION"),eq("SUCCESS"));
 }
 @Test void failuresAreGenericAndCsrfRequired()throws Exception{
  mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isForbidden());
  for(String user:List.of("INACTIVE","LOCKED","SUSPENDED","unknown")) login(csrf(new MockHttpSession()),user,"password").andExpect(status().isUnauthorized()).andExpect(content().string(""));
  login(csrf(new MockHttpSession()),"ACTIVE","wrong").andExpect(status().isUnauthorized());
  verify(jdbc,times(5)).update(anyString(),any(UUID.class),isNull(),eq("LOGIN_FAILURE"),eq("AUTHENTICATION"),eq("DENIED"));
 }
 @Test void exactOriginCors()throws Exception{
  mvc.perform(options("/api/v1/auth/login").header("Origin","http://localhost:5173").header("Access-Control-Request-Method","POST")).andExpect(status().isOk()).andExpect(header().string("Access-Control-Allow-Origin","http://localhost:5173")).andExpect(header().string("Access-Control-Allow-Credentials","true"));
  mvc.perform(options("/api/v1/auth/login").header("Origin","http://evil.example").header("Access-Control-Request-Method","POST")).andExpect(status().isForbidden());
 }
 @Test void explicitPermissionsAreIndependentAndOtherClinicalRoutesRemainDenied()throws Exception{
  Csrf reader=csrf(new MockHttpSession()); login(reader,"patients.read","password").andExpect(status().isNoContent());
  mvc.perform(get("/api/v1/patients").session(reader.session())).andExpect(status().isOk());
  mvc.perform(get("/api/v1/patients/{id}", id).session(reader.session())).andExpect(status().isNotFound());
  mvc.perform(get("/api/v1/patients/{id}/records", id).session(reader.session())).andExpect(status().isForbidden());
  Csrf readToken=csrf(reader.session()); mvc.perform(post("/api/v1/patients").session(reader.session()).header(readToken.header(),readToken.token()).contentType(MediaType.APPLICATION_JSON).content("{\"fullName\":\"Example\"}")).andExpect(status().isForbidden());
  Csrf creator=csrf(new MockHttpSession()); login(creator,"patients.create","password").andExpect(status().isNoContent());
  mvc.perform(get("/api/v1/patients").session(creator.session())).andExpect(status().isForbidden());
  mvc.perform(get("/api/v1/patients/{id}", id).session(creator.session())).andExpect(status().isForbidden());
  Csrf createToken=csrf(creator.session()); mvc.perform(post("/api/v1/patients").session(creator.session()).header(createToken.header(),createToken.token()).contentType(MediaType.APPLICATION_JSON).content("{\"fullName\":\"  \"}")).andExpect(status().isBadRequest());
  mvc.perform(get("/api/v1/appointments").session(creator.session())).andExpect(status().isForbidden());
 }
}
