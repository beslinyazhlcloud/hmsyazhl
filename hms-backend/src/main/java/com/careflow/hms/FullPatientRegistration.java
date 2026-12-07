package com.careflow.hms;

import java.time.LocalDate;
import java.util.List;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

/** Input contract for the full form; not yet exposed by an endpoint. */
record FullPatientRegistration(
    @NotBlank @Size(max=100) String firstName,
    @Size(max=100) String middleName, @Size(max=100) String lastName,
    @PastOrPresent LocalDate dateOfBirth, @Min(0) @Max(130) Integer estimatedAge,
    @NotBlank @Size(max=40) String gender, @Size(max=10) String bloodGroup,
    @Size(max=40) String maritalStatus, @Size(max=200) String occupation,
    @Size(max=80) String preferredLanguage, @Size(max=30) String mobile,
    @Size(max=30) String alternateMobile, @Email @Size(max=254) String email,
    @Size(max=255) String addressLine1, @Size(max=255) String addressLine2,
    @Size(max=100) String village, @Size(max=100) String city,
    @Size(max=100) String district, @Size(max=100) String state,
    @Size(max=20) String postalCode, @Size(max=80) String country,
    @Size(max=80) String patientCategory, @Size(max=80) String referralSource,
    @Size(max=80) String identityType, @Size(max=200) String identityName,
    @Pattern(regexp="[A-Za-z0-9]{4}") String identityLastFour,
    @Size(max=1000) String identityNotes,
    boolean reminders, boolean smsNotifications, boolean emailNotifications,
    boolean healthTips, boolean festivalGreetings,
    @NotNull @Size(max=20) List<@NotNull @Valid EmergencyContact> emergencyContacts,
    @NotNull @Valid ReportedHistory reportedHistory,
    @Size(max=150) String initialDepartment, @Size(max=1000) String visitReason
) {
    @AssertTrue(message="Provide either date of birth or estimated age")
    @com.fasterxml.jackson.annotation.JsonIgnore
    public boolean isAgeAvailable() { return dateOfBirth != null || estimatedAge != null; }
    @Override public String toString() { return "FullPatientRegistration[redacted]"; }

    record EmergencyContact(@NotBlank @Size(max=200) String name,
        @NotBlank @Size(max=80) String relationship, @NotBlank @Size(max=30) String mobile,
        @Size(max=30) String alternateMobile, @Size(max=500) String address) {
        @Override public String toString() { return "EmergencyContact[redacted]"; }
    }
    record ReportedHistory(@NotNull AllergyStatus allergyStatus,
        @NotNull @Size(max=50) List<@NotBlank @Size(max=200) String> allergies,
        @Size(max=5000) String conditions, @Size(max=5000) String medications,
        @Size(max=5000) String surgeries, @Size(max=5000) String assistance,
        @Size(max=5000) String notes) {
        @AssertTrue(message="Allergy status and allergy list must agree")
        @com.fasterxml.jackson.annotation.JsonIgnore
        public boolean isAllergyStatusConsistent() {
            return allergyStatus != null && allergies != null &&
                (allergyStatus == AllergyStatus.REPORTED ? !allergies.isEmpty() : allergies.isEmpty());
        }
        @Override public String toString() { return "ReportedHistory[redacted]"; }
    }
    enum AllergyStatus { UNKNOWN, NONE_REPORTED, REPORTED }
}
