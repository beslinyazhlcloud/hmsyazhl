package com.careflow.hms;

import static org.junit.jupiter.api.Assertions.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.Validation;
import org.junit.jupiter.api.Test;

class FullPatientRegistrationTest {
    private final ObjectMapper json = new ObjectMapper().findAndRegisterModules();
    private final jakarta.validation.Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

    private FullPatientRegistration parse(String extra) throws Exception {
        return json.readValue("{\"firstName\":\"Synthetic\",\"estimatedAge\":20,\"gender\":\"Other\",\"emergencyContacts\":[],\"reportedHistory\":{\"allergyStatus\":\"UNKNOWN\",\"allergies\":[]}" + extra + "}", FullPatientRegistration.class);
    }

    @Test void acceptsSyntheticRegistrationAndRedactsDetails() throws Exception {
        var input = parse(",\"city\":\"Example\"");
        assertTrue(validator.validate(input).isEmpty());
        assertFalse(input.toString().contains("Synthetic"));
    }

    @Test void rejectsFutureBirthDateAndInvalidIdentity() throws Exception {
        var input = parse(",\"dateOfBirth\":\"2999-01-01\",\"identityLastFour\":\"12345\"");
        var violations = validator.validate(input);
        assertTrue(violations.stream().anyMatch(v -> v.getPropertyPath().toString().equals("dateOfBirth")));
        assertTrue(violations.stream().anyMatch(v -> v.getPropertyPath().toString().equals("identityLastFour")));
    }

    @Test void rejectsInconsistentAllergyStatus() throws Exception {
        var history = new FullPatientRegistration.ReportedHistory(FullPatientRegistration.AllergyStatus.NONE_REPORTED, java.util.List.of("Synthetic"), null, null, null, null, null);
        assertFalse(validator.validate(history).isEmpty());
        assertFalse(history.toString().contains("Synthetic"));
    }
}
