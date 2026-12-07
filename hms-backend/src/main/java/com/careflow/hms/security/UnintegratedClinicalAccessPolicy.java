package com.careflow.hms.security;

import java.util.UUID;
import org.springframework.stereotype.Service;

/** Fail closed until clinical resources and verified staff assignments are integrated. */
@Service
public class UnintegratedClinicalAccessPolicy implements ClinicalAccessPolicy {
    @Override public boolean canAccessDepartment(UUID userId, UUID departmentId) { return false; }
    @Override public boolean canAccessPatient(UUID userId, UUID patientId) { return false; }
    @Override public boolean canFinalizeClinicalDocument(UUID userId, UUID patientId) { return false; }
}
