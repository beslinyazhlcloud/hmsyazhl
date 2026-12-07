package com.careflow.hms.security;

import java.util.UUID;

/** Contracts for clinical access decisions. Missing integration must deny access. */
public interface ClinicalAccessPolicy {
    boolean canAccessDepartment(UUID userId, UUID departmentId);
    boolean canAccessPatient(UUID userId, UUID patientId);
    boolean canFinalizeClinicalDocument(UUID userId, UUID patientId);
}
