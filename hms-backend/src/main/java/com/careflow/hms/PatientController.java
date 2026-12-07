package com.careflow.hms;

import java.sql.Date;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.core.context.SecurityContextHolder;
import com.careflow.hms.identity.AccountPrincipal;

/** Initial patient directory API. Authentication and deployment are not yet production-ready. */
@RestController
@RequestMapping("/api/v1/patients")
class PatientController {
    record Registration(String fullName, LocalDate dateOfBirth, String mobile) { @Override public String toString() { return "Registration[redacted]"; } }
    record Patient(UUID id, String fullName, LocalDate dateOfBirth, String mobile, Instant createdAt) { @Override public String toString() { return "Patient[redacted]"; } }
    private final JdbcTemplate jdbc;
    PatientController(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    Patient register(@RequestBody Registration input) {
        String name = input.fullName() == null ? "" : input.fullName().trim();
        String mobile = input.mobile() == null ? null : input.mobile().trim();
        if (name.isEmpty() || name.length() > 200 || (mobile != null && mobile.length() > 30)
                || (input.dateOfBirth() != null && input.dateOfBirth().isAfter(LocalDate.now(java.time.ZoneId.of("Asia/Kolkata"))))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid patient details");
        }
        UUID id = UUID.randomUUID();
        Patient patient = jdbc.queryForObject("INSERT INTO patient_registration (id, full_name, date_of_birth, mobile) VALUES (?, ?, ?, ?) RETURNING id, full_name, date_of_birth, mobile, created_at",
                PatientController::mapPatient, id, name, input.dateOfBirth(), mobile == null || mobile.isEmpty() ? null : mobile);
        audit("PATIENT_CREATE", id);
        return patient;
    }

    @GetMapping
    @Transactional
    List<Patient> list(@RequestParam(defaultValue = "") String query,
                       @RequestParam(defaultValue = "0") int offset,
                       @RequestParam(defaultValue = "25") int limit) {
        if (offset < 0 || limit < 1 || limit > 100 || query.length() > 200)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid search parameters");
        String escaped = query.trim().toLowerCase(java.util.Locale.ROOT).replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
        List<Patient> patients = jdbc.query("SELECT id, full_name, date_of_birth, mobile, created_at FROM patient_registration WHERE lower(full_name) LIKE ? ESCAPE '\\' ORDER BY created_at DESC, id LIMIT ? OFFSET ?",
                PatientController::mapPatient, "%" + escaped + "%", limit, offset);
        audit("PATIENT_SEARCH", null);
        return patients;
    }

    @GetMapping("/{id}")
    @Transactional
    Patient detail(@PathVariable UUID id) {
        List<Patient> patients = jdbc.query("SELECT id, full_name, date_of_birth, mobile, created_at FROM patient_registration WHERE id = ?", PatientController::mapPatient, id);
        if (patients.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Patient not found");
        audit("PATIENT_READ", id);
        return patients.get(0);
    }

    private void audit(String action, UUID target) {
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof AccountPrincipal principal))
            throw new IllegalStateException("A database account is required for patient audit");
        int inserted = jdbc.update("INSERT INTO audit_logs (id, actor_user_id, action, target_type, target_id, outcome) VALUES (?, ?, ?, ?, ?, ?)",
                UUID.randomUUID(), principal.id(), action, "PATIENT", target, "SUCCESS");
        if (inserted != 1) throw new IllegalStateException("Patient audit could not be recorded");
    }

    private static Patient mapPatient(java.sql.ResultSet rs, int row) throws java.sql.SQLException {
        Date birth = rs.getDate("date_of_birth");
        return new Patient(rs.getObject("id", UUID.class), rs.getString("full_name"),
                birth == null ? null : birth.toLocalDate(), rs.getString("mobile"), rs.getTimestamp("created_at").toInstant());
    }
}
