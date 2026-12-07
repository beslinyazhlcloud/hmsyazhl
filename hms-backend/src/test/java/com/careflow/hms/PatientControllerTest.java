package com.careflow.hms;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.AfterEach;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

class PatientControllerTest {
    private final JdbcTemplate jdbc = mock(JdbcTemplate.class);
    private final MockMvc mvc = MockMvcBuilders.standaloneSetup(new PatientController(jdbc)).build();
    private final java.util.UUID actor = java.util.UUID.randomUUID();
    @BeforeEach void authenticate() {
        var principal = new com.careflow.hms.identity.AccountPrincipal(actor,"test","",com.careflow.hms.identity.AccountStatus.ACTIVE,List.of());
        org.springframework.security.core.context.SecurityContextHolder.getContext().setAuthentication(org.springframework.security.authentication.UsernamePasswordAuthenticationToken.authenticated(principal,null,List.of()));
        when(jdbc.update(anyString(),any(),any(),any(),any(),any(),any())).thenReturn(1);
    }
    @AfterEach void clearAuthentication() { org.springframework.security.core.context.SecurityContextHolder.clearContext(); }

    @Test void rejectsEmptyNameBeforeDatabaseWrite() throws Exception {
        mvc.perform(post("/api/v1/patients").contentType(MediaType.APPLICATION_JSON).content("{\"fullName\":\"  \"}"))
           .andExpect(status().isBadRequest());
        verifyNoInteractions(jdbc);
    }
    @Test void rejectsFutureDateOfBirth() throws Exception {
        mvc.perform(post("/api/v1/patients").contentType(MediaType.APPLICATION_JSON).content("{\"fullName\":\"Test\",\"dateOfBirth\":\"2999-01-01\"}"))
           .andExpect(status().isBadRequest());
        verifyNoInteractions(jdbc);
    }
    @Test void rejectsExcessivePageSize() throws Exception {
        mvc.perform(get("/api/v1/patients").param("limit", "101")).andExpect(status().isBadRequest());
        verifyNoInteractions(jdbc);
    }
    @Test void escapesSearchWildcards() throws Exception {
        when(jdbc.query(anyString(), any(RowMapper.class), any(), any(), any())).thenReturn(List.of());
        mvc.perform(get("/api/v1/patients").param("query", "A%_"))
           .andExpect(status().isOk()).andExpect(content().json("[]"));
        verify(jdbc).query(anyString(), any(RowMapper.class), eq("%a\\%\\_%"), eq(25), eq(0));
        verify(jdbc).update(contains("INSERT INTO audit_logs"),any(),eq(actor),eq("PATIENT_SEARCH"),eq("PATIENT"),isNull(),eq("SUCCESS"));
    }
    @Test void createsPatientWithTrimmedFields() throws Exception {
        var patient = new PatientController.Patient(java.util.UUID.randomUUID(), "Example", null, "123", java.time.Instant.now());
        when(jdbc.queryForObject(anyString(), any(RowMapper.class), any(), any(), any(), any())).thenReturn(patient);
        mvc.perform(post("/api/v1/patients").contentType(MediaType.APPLICATION_JSON).content("{\"fullName\":\" Example \",\"mobile\":\" 123 \"}"))
           .andExpect(status().isCreated()).andExpect(jsonPath("$.fullName").value("Example"));
        verify(jdbc).queryForObject(anyString(), any(RowMapper.class), any(), eq("Example"), isNull(), eq("123"));
        verify(jdbc).update(contains("INSERT INTO audit_logs"),any(),eq(actor),eq("PATIENT_CREATE"),eq("PATIENT"),any(),eq("SUCCESS"));
    }
    @Test void readsAndAuditsPatientDetails() throws Exception {
        var id = java.util.UUID.randomUUID();
        var patient = new PatientController.Patient(id, "Synthetic Example", null, null, java.time.Instant.now());
        when(jdbc.query(anyString(), any(RowMapper.class), eq(id))).thenReturn(List.of(patient));
        mvc.perform(get("/api/v1/patients/{id}", id)).andExpect(status().isOk()).andExpect(jsonPath("$.fullName").value("Synthetic Example"));
        verify(jdbc).update(contains("INSERT INTO audit_logs"),any(),eq(actor),eq("PATIENT_READ"),eq("PATIENT"),eq(id),eq("SUCCESS"));
    }
    @Test void missingPatientReturnsNotFound() throws Exception {
        var id = java.util.UUID.randomUUID();
        when(jdbc.query(anyString(), any(RowMapper.class), eq(id))).thenReturn(List.of());
        mvc.perform(get("/api/v1/patients/{id}", id)).andExpect(status().isNotFound());
        verify(jdbc, never()).update(anyString(),any(),any(),any(),any(),any(),any());
    }
}
