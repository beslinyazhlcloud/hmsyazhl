package com.careflow.hms;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import java.util.Base64;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.core.userdetails.*;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
@WebMvcTest(controllers = {PatientController.class, HealthController.class})
@Import(SecurityConfig.class)
class SecurityConfigTest {
 @Autowired MockMvc mvc;
 @MockitoBean UserDetailsService users;
 @MockitoBean org.springframework.jdbc.core.JdbcTemplate jdbc;
 @BeforeEach void setup(){when(users.loadUserByUsername("test-admin")).thenReturn(User.withUsername("test-admin").password(new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder().encode("test-password")).roles("SUPER_ADMIN").build());}
 private String auth(String pass){return "Basic "+Base64.getEncoder().encodeToString(("test-admin:"+pass).getBytes(java.nio.charset.StandardCharsets.UTF_8));}
 @Test void patientDirectoryIsAvailableWithoutSignIn() throws Exception {when(jdbc.update(anyString(), any(Object[].class))).thenReturn(1); mvc.perform(get("/api/v1/patients")).andExpect(status().isOk());}
 @Test void superAdminDoesNotAutomaticallyAccessPatientDirectory() throws Exception {mvc.perform(get("/api/v1/patients").header("Authorization",auth("test-password"))).andExpect(status().isForbidden());}
 @Test void incorrectPasswordIsRejected() throws Exception {mvc.perform(get("/api/v1/patients").header("Authorization",auth("wrong"))).andExpect(status().isUnauthorized());}
 @Test void unfinishedOpdApiRemainsDeniedEvenForAdministrator() throws Exception {mvc.perform(get("/api/v1/opd/visits").header("Authorization",auth("test-password"))).andExpect(status().isForbidden());}
}
