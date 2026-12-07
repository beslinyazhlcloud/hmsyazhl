package com.careflow.hms;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

class HealthControllerTest {
    private final JdbcTemplate jdbc = mock(JdbcTemplate.class);
    private final org.springframework.test.web.servlet.MockMvc mvc = MockMvcBuilders.standaloneSetup(new HealthController(jdbc)).build();

    @Test void reportsHealthyDatabase() throws Exception {
        when(jdbc.queryForObject("select 1", Integer.class)).thenReturn(1);
        mvc.perform(get("/api/v1/health")).andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("UP")).andExpect(jsonPath("$.database").value("UP"));
    }

    @Test void reportsDatabaseFailureWithoutExposingDetails() throws Exception {
        when(jdbc.queryForObject("select 1", Integer.class)).thenThrow(new DataAccessResourceFailureException("secret connection detail"));
        mvc.perform(get("/api/v1/health")).andExpect(status().isServiceUnavailable())
            .andExpect(jsonPath("$.status").value("DOWN")).andExpect(jsonPath("$.database").value("DOWN"))
            .andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("secret"))));
    }

    @Test void reportsUnexpectedDatabaseResultAsUnavailable() throws Exception {
        when(jdbc.queryForObject("select 1", Integer.class)).thenReturn(0);
        mvc.perform(get("/api/v1/health")).andExpect(status().isServiceUnavailable());
    }
}
