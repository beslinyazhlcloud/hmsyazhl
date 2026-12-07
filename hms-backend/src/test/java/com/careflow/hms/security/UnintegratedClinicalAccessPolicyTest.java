package com.careflow.hms.security;

import static org.junit.jupiter.api.Assertions.assertFalse;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class UnintegratedClinicalAccessPolicyTest {
    @Test void deniesClinicalAccessUntilIntegrated() {
        ClinicalAccessPolicy policy = new UnintegratedClinicalAccessPolicy();
        UUID user = UUID.randomUUID(), resource = UUID.randomUUID();
        assertFalse(policy.canAccessDepartment(user, resource));
        assertFalse(policy.canAccessPatient(user, resource));
        assertFalse(policy.canFinalizeClinicalDocument(user, resource));
    }
}
