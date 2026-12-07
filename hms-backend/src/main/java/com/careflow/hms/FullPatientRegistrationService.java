package com.careflow.hms;

import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.SqlArrayValue;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Transactional persistence for the full registration form. */
@Service
class FullPatientRegistrationService {
    private final JdbcTemplate jdbc;
    FullPatientRegistrationService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Transactional
    UUID create(FullPatientRegistration p, UUID actor) {
        UUID id = UUID.randomUUID();
        String fullName = java.util.stream.Stream.of(p.firstName(), p.middleName(), p.lastName())
            .filter(s -> s != null && !s.isBlank()).map(String::trim).collect(java.util.stream.Collectors.joining(" "));
        if (fullName.length() > 200) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "Invalid patient details");
        jdbc.update("INSERT INTO patient_registration(id,full_name,date_of_birth,mobile) VALUES (?,?,?,?)", id,fullName,p.dateOfBirth(),p.mobile());
        jdbc.update("INSERT INTO patient_registration_details(patient_id,first_name,middle_name,last_name,estimated_age,gender,blood_group,marital_status,occupation,preferred_language,alternate_mobile,email,address_line_1,address_line_2,village,city,district,state,postal_code,country,patient_category,referral_source,identity_type,identity_name,identity_last_four,identity_notes,reminders,sms_notifications,email_notifications,health_tips,festival_greetings) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            id,p.firstName(),p.middleName(),p.lastName(),p.estimatedAge(),p.gender(),p.bloodGroup(),p.maritalStatus(),p.occupation(),p.preferredLanguage(),p.alternateMobile(),p.email(),p.addressLine1(),p.addressLine2(),p.village(),p.city(),p.district(),p.state(),p.postalCode(),p.country(),p.patientCategory(),p.referralSource(),p.identityType(),p.identityName(),p.identityLastFour(),p.identityNotes(),p.reminders(),p.smsNotifications(),p.emailNotifications(),p.healthTips(),p.festivalGreetings());
        for (var contact : p.emergencyContacts()) jdbc.update("INSERT INTO patient_emergency_contacts(id,patient_id,contact_name,relationship,mobile,alternate_mobile,address) VALUES (?,?,?,?,?,?,?)", UUID.randomUUID(),id,contact.name(),contact.relationship(),contact.mobile(),contact.alternateMobile(),contact.address());
        var history = p.reportedHistory();
        jdbc.update("INSERT INTO patient_reported_history(patient_id,allergy_status,allergies,conditions,medications,surgeries,assistance,notes) VALUES (?,?,?,?,?,?,?,?)", id,history.allergyStatus().name(),new SqlArrayValue("text",history.allergies().toArray()),history.conditions(),history.medications(),history.surgeries(),history.assistance(),history.notes());
        String department = blankToNull(p.initialDepartment()), reason = blankToNull(p.visitReason());
        if (department != null || reason != null) jdbc.update("INSERT INTO patient_visits(id,patient_id,initial_department,visit_reason) VALUES (?,?,?,?)", UUID.randomUUID(),id,department,reason);
        if (jdbc.update("INSERT INTO audit_logs(id,actor_user_id,action,target_type,target_id,outcome) VALUES (?,?,'PATIENT_CREATE','PATIENT',?,'SUCCESS')", UUID.randomUUID(),actor,id) != 1) throw new IllegalStateException("Patient audit could not be recorded");
        return id;
    }
    record FullPatient(UUID id, FullPatientRegistration registration) {
        @Override public String toString() { return "FullPatient[redacted]"; }
    }
    @Transactional
    FullPatient read(UUID id, UUID actor) {
        var contacts=jdbc.query("SELECT contact_name,relationship,mobile,alternate_mobile,address FROM patient_emergency_contacts WHERE patient_id=? ORDER BY id", (r,n)->new FullPatientRegistration.EmergencyContact(r.getString(1),r.getString(2),r.getString(3),r.getString(4),r.getString(5)),id);
        var patients=jdbc.query("SELECT p.date_of_birth,p.mobile,d.*,h.allergy_status,h.allergies,h.conditions,h.medications,h.surgeries,h.assistance,h.notes,v.initial_department,v.visit_reason FROM patient_registration p JOIN patient_registration_details d ON d.patient_id=p.id JOIN patient_reported_history h ON h.patient_id=p.id LEFT JOIN LATERAL (SELECT initial_department,visit_reason FROM patient_visits WHERE patient_id=p.id ORDER BY created_at,id LIMIT 1) v ON true WHERE p.id=?", (r,n)-> {
            var dob=r.getDate("date_of_birth"); var sqlArray=r.getArray("allergies");
            var history=new FullPatientRegistration.ReportedHistory(FullPatientRegistration.AllergyStatus.valueOf(r.getString("allergy_status")),java.util.Arrays.asList((String[])sqlArray.getArray()),r.getString("conditions"),r.getString("medications"),r.getString("surgeries"),r.getString("assistance"),r.getString("notes"));
            return new FullPatientRegistration(r.getString("first_name"),r.getString("middle_name"),r.getString("last_name"),dob==null?null:dob.toLocalDate(),(Integer)r.getObject("estimated_age"),r.getString("gender"),r.getString("blood_group"),r.getString("marital_status"),r.getString("occupation"),r.getString("preferred_language"),r.getString("mobile"),r.getString("alternate_mobile"),r.getString("email"),r.getString("address_line_1"),r.getString("address_line_2"),r.getString("village"),r.getString("city"),r.getString("district"),r.getString("state"),r.getString("postal_code"),r.getString("country"),r.getString("patient_category"),r.getString("referral_source"),r.getString("identity_type"),r.getString("identity_name"),r.getString("identity_last_four"),r.getString("identity_notes"),r.getBoolean("reminders"),r.getBoolean("sms_notifications"),r.getBoolean("email_notifications"),r.getBoolean("health_tips"),r.getBoolean("festival_greetings"),contacts,history,r.getString("initial_department"),r.getString("visit_reason"));
        },id);
        if(patients.isEmpty()) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND,"Patient not found");
        if(jdbc.update("INSERT INTO audit_logs(id,actor_user_id,action,target_type,target_id,outcome) VALUES (?,?,'PATIENT_READ','PATIENT',?,'SUCCESS')",UUID.randomUUID(),actor,id)!=1) throw new IllegalStateException("Patient audit could not be recorded");
        return new FullPatient(id,patients.get(0));
    }
    private static String blankToNull(String value) { return value == null || value.isBlank() ? null : value; }
}
