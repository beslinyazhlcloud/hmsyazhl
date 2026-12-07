package com.careflow.hms;

import static org.junit.jupiter.api.Assertions.*;
import java.util.UUID;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest @Transactional
@EnabledIfSystemProperty(named="migration.test", matches="true")
class FullPatientRegistrationDatabaseTest {
    @Autowired JdbcTemplate jdbc;
    @Autowired FullPatientRegistrationService service;
    @Autowired ObjectMapper json;

    @Test void persistsLinkedSyntheticRegistrationAndAudit() throws Exception {
        assertEquals("hms_security_test", jdbc.queryForObject("select current_database()", String.class));
        assertEquals("hms_test_user", jdbc.queryForObject("select current_user", String.class));
        assertEquals(5433, jdbc.queryForObject("select inet_server_port()", Integer.class));
        UUID actor=UUID.randomUUID();
        jdbc.update("insert into users(id,username,password_hash,status) values (?,?,?,'ACTIVE')",actor,"synthetic_"+actor,"test-only-hash");
        var input=json.readValue("""
            {"firstName":"Synthetic","lastName":"Patient","estimatedAge":20,"gender":"Other",
            "city":"Test city","emergencyContacts":[{"name":"Synthetic contact","relationship":"Other","mobile":"0000000000"}],
            "reportedHistory":{"allergyStatus":"REPORTED","allergies":["Synthetic allergy"],"conditions":"Synthetic condition"},
            "visitReason":"Synthetic visit"}
            """, FullPatientRegistration.class);
        UUID patient=service.create(input,actor);
        assertEquals("Synthetic Patient",jdbc.queryForObject("select full_name from patient_registration where id=?",String.class,patient));
        assertEquals("Test city",jdbc.queryForObject("select city from patient_registration_details where patient_id=?",String.class,patient));
        assertEquals("Synthetic contact",jdbc.queryForObject("select contact_name from patient_emergency_contacts where patient_id=?",String.class,patient));
        assertEquals("Synthetic condition",jdbc.queryForObject("select conditions from patient_reported_history where patient_id=?",String.class,patient));
        assertEquals("Synthetic visit",jdbc.queryForObject("select visit_reason from patient_visits where patient_id=?",String.class,patient));
        assertEquals(1,jdbc.queryForObject("select count(*) from audit_logs where actor_user_id=? and target_id=? and action='PATIENT_CREATE'",Integer.class,actor,patient));
    }
}
