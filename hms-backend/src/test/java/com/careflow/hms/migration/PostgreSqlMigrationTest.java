package com.careflow.hms.migration;

import static org.junit.jupiter.api.Assertions.*;
import java.sql.*;
import java.util.*;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;

@EnabledIfSystemProperty(named="migration.test", matches="true")
class PostgreSqlMigrationTest {
    private static final String URL = "jdbc:postgresql://localhost:5433/hms_security_test";
    private static String required(String key) {
        String value = System.getenv(key);
        if (value == null || value.isBlank()) throw new IllegalStateException("Missing environment variable " + key);
        return value;
    }
    @Test void migrateAndVerifySchema() throws Exception {
        String user = required("HMS_MIGRATION_TEST_USER");
        String password = required("HMS_MIGRATION_TEST_PASSWORD");
        assertEquals("hms_test_user", user, "Only the dedicated test user is permitted");
        try (Connection c = DriverManager.getConnection(URL, user, password); Statement s = c.createStatement()) {
            try (ResultSet rs = s.executeQuery("SELECT current_database(), current_user, inet_server_port()")) {
                assertTrue(rs.next()); assertEquals("hms_security_test", rs.getString(1));
                assertEquals("hms_test_user", rs.getString(2)); assertEquals(5433, rs.getInt(3));
            }
            try (ResultSet rs = s.executeQuery("SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg_toast%' AND c.relkind IN ('r','p','v','m','S','f') AND NOT (n.nspname='public' AND c.relname='flyway_schema_history')")) {
                assertTrue(rs.next());
                if (rs.getInt(1) != 0) {
                    try (ResultSet history = s.executeQuery("SELECT to_regclass('public.flyway_schema_history') IS NOT NULL")) {
                        assertTrue(history.next()); assertTrue(history.getBoolean(1), "Nonempty database without Flyway history; refusing migration");
                    }
                    try (ResultSet history = s.executeQuery("SELECT count(*) FROM public.flyway_schema_history WHERE success AND version IN ('1','2')")) {
                        assertTrue(history.next()); assertEquals(2, history.getInt(1), "Database is not a completed V1/V2 test schema; refusing migration");
                    }
                    try (ResultSet history = s.executeQuery("SELECT to_regclass('public.patient_registration') IS NOT NULL, EXISTS (SELECT 1 FROM public.flyway_schema_history WHERE version='3' AND success)")) {
                        assertTrue(history.next());
                        assertEquals(history.getBoolean(2), history.getBoolean(1), "Patient table and successful V3 history disagree; refusing migration");
                    }
                    try (ResultSet history = s.executeQuery("SELECT count(*) FROM public.flyway_schema_history WHERE NOT success OR (version IS NOT NULL AND version NOT IN ('1','2','3','4','5','6'))")) {
                        assertTrue(history.next()); assertEquals(0, history.getInt(1), "Unexpected or failed migration history; refusing migration");
                    }
                }
            }
        }
        try (Connection c = DriverManager.getConnection(URL, user, password); Statement s = c.createStatement(); ResultSet r = s.executeQuery("SELECT to_regclass('public.flyway_schema_history') IS NOT NULL, to_regclass('public.doctor_schedules') IS NOT NULL, to_regclass('public.hospital_scheduling_settings') IS NOT NULL")) {
            assertTrue(r.next()); boolean hasHistory=r.getBoolean(1), hasSchedules=r.getBoolean(2), hasSettings=r.getBoolean(3);
            boolean hasV6=false;
            if(hasHistory) try(Statement h=c.createStatement();ResultSet v=h.executeQuery("SELECT EXISTS (SELECT 1 FROM public.flyway_schema_history WHERE version='6' AND success)")){assertTrue(v.next());hasV6=v.getBoolean(1);}
            assertEquals(hasV6,hasSchedules,"Schedule table and V6 history disagree; refusing migration"); assertEquals(hasV6,hasSettings,"Settings table and V6 history disagree; refusing migration");
        }
        Flyway flyway = Flyway.configure().dataSource(URL, user, password).schemas("public").target("6").ignoreMigrationPatterns("*:pending").cleanDisabled(true).baselineOnMigrate(false).load();
        assertTrue(flyway.validateWithResult().validationSuccessful, "Existing Flyway history must validate before migration");
        flyway.migrate();
        assertTrue(flyway.validateWithResult().validationSuccessful);
        try (Connection c = DriverManager.getConnection(URL, user, password); Statement s = c.createStatement()) {
            Set<String> tables = names(s, "SELECT tablename FROM pg_tables WHERE schemaname='public'");
            assertTrue(tables.containsAll(Set.of("users","roles","permissions","user_roles","role_permissions","departments","staff","audit_logs","patient_assignments","staff_department_assignments","password_reset_tokens","patient_registration","flyway_schema_history")));
            assertTrue(tables.containsAll(Set.of("patient_registration_details", "patient_emergency_contacts", "patient_reported_history", "patient_visits")));
            assertTrue(tables.containsAll(Set.of("appointments","doctor_schedules","hospital_scheduling_settings")));
            Set<String> columns = names(s, "SELECT table_name || '.' || column_name FROM information_schema.columns WHERE table_schema='public'");
            assertTrue(columns.containsAll(Set.of("users.status","users.password_hash","users.version","users.failed_login_attempts","roles.system_defined","departments.code","staff.department_id","audit_logs.correlation_id","audit_logs.metadata","password_reset_tokens.token_hash","password_reset_tokens.expires_at","password_reset_tokens.used_at")));
            Set<String> indexes = names(s, "SELECT indexname FROM pg_indexes WHERE schemaname='public'");
            assertTrue(indexes.containsAll(Set.of("users_username_unique","departments_code_unique","active_patient_assignment_unique","active_staff_department_unique","password_reset_user_idx","audit_logs_occurred_idx","patient_registration_name_idx")));
            try (ResultSet rs = s.executeQuery("SELECT count(*) FROM pg_constraint c JOIN pg_namespace n ON n.oid=c.connamespace WHERE n.nspname='public' AND c.contype='f'")) { assertTrue(rs.next()); assertEquals(20, rs.getInt(1)); }
            try (ResultSet rs = s.executeQuery("SELECT count(*) FROM public.flyway_schema_history WHERE success AND version IN ('1','2','3','4','5','6')")) { assertTrue(rs.next()); assertEquals(6, rs.getInt(1)); }
            try (ResultSet rs = s.executeQuery("SELECT count(*) FROM pg_constraint WHERE conrelid='public.appointments'::regclass AND confrelid='public.patient_registration'::regclass AND contype='f'")) { assertTrue(rs.next()); assertEquals(1, rs.getInt(1)); }
            try (ResultSet rs = s.executeQuery("SELECT column_name, data_type, character_maximum_length, is_nullable, column_default FROM information_schema.columns WHERE table_schema='public' AND table_name='patient_registration' ORDER BY ordinal_position")) {
                assertTrue(rs.next()); assertEquals("id",rs.getString(1)); assertEquals("uuid",rs.getString(2)); assertEquals("NO",rs.getString(4));
                assertTrue(rs.next()); assertEquals("full_name",rs.getString(1)); assertEquals("character varying",rs.getString(2)); assertEquals(200,rs.getInt(3)); assertEquals("NO",rs.getString(4));
                assertTrue(rs.next()); assertEquals("date_of_birth",rs.getString(1)); assertEquals("date",rs.getString(2)); assertEquals("YES",rs.getString(4));
                assertTrue(rs.next()); assertEquals("mobile",rs.getString(1)); assertEquals("character varying",rs.getString(2)); assertEquals(30,rs.getInt(3)); assertEquals("YES",rs.getString(4));
                assertTrue(rs.next()); assertEquals("created_at",rs.getString(1)); assertEquals("timestamp with time zone",rs.getString(2)); assertEquals("NO",rs.getString(4)); assertTrue(rs.getString(5).contains("now()")); assertFalse(rs.next());
            }
            try (ResultSet rs = s.executeQuery("SELECT timezone FROM hospital_scheduling_settings WHERE singleton")) { assertTrue(rs.next()); assertEquals("Asia/Kolkata",rs.getString(1)); assertFalse(rs.next()); }
            try (ResultSet rs = s.executeQuery("SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conname='users_status_check' AND conrelid='public.users'::regclass")) { assertTrue(rs.next()); assertTrue(rs.getString(1).contains("SUSPENDED")); }
        }
    }
    @Test void freshSqlAndLegacyConflictRollBack() throws Exception {
        String user=required("HMS_MIGRATION_TEST_USER"); assertEquals("hms_test_user",user);
        try (Connection c=DriverManager.getConnection(URL,user,required("HMS_MIGRATION_TEST_PASSWORD")); Statement s=c.createStatement()) {
            try (ResultSet rs=s.executeQuery("SELECT current_database(), current_user, inet_server_port()")) { assertTrue(rs.next()); assertEquals("hms_security_test",rs.getString(1)); assertEquals("hms_test_user",rs.getString(2)); assertEquals(5433,rs.getInt(3)); }
            c.setAutoCommit(false);
            try {
                s.execute("CREATE TEMP TABLE hms_fixture_marker (id integer)"); s.execute("SET LOCAL search_path TO pg_temp");
                for(String migration:List.of("V1__identity_and_access.sql","V2__identity_support.sql","V3__patient_registration.sql"))
                    executeTemporaryMigration(c,migration);
                try(ResultSet rs=s.executeQuery("SELECT count(*) FROM permissions")){assertTrue(rs.next()); assertEquals(0,rs.getInt(1));}
                try(ResultSet rs=s.executeQuery("SELECT count(*) FROM role_permissions")){assertTrue(rs.next()); assertEquals(0,rs.getInt(1));}
                UUID id=UUID.randomUUID();
                try(PreparedStatement insert=c.prepareStatement("INSERT INTO patient_registration(id,full_name,date_of_birth,mobile) VALUES (?,?,?,?)")){insert.setObject(1,id);insert.setString(2,"Synthetic example");insert.setDate(3,java.sql.Date.valueOf("2000-01-01"));insert.setString(4,"0000000000");assertEquals(1,insert.executeUpdate());}
                try(ResultSet rs=s.executeQuery("SELECT count(*) FROM patient_registration WHERE lower(full_name) LIKE '%synthetic%' AND created_at IS NOT NULL")){assertTrue(rs.next());assertEquals(1,rs.getInt(1));}
                Savepoint beforeConflict=c.setSavepoint();
                assertThrows(org.springframework.jdbc.datasource.init.ScriptException.class,()->executeTemporaryMigration(c,"V3__patient_registration.sql"));
                c.rollback(beforeConflict);
                try(ResultSet rs=s.executeQuery("SELECT count(*) FROM patient_registration")){assertTrue(rs.next());assertEquals(1,rs.getInt(1));}
            } finally {c.rollback();}
        }
    }
    @Test void v4LinksRegistrationAndRollsBackSyntheticFixtures() throws Exception {
        assertEquals("hms_test_user", required("HMS_MIGRATION_TEST_USER"));
        try (Connection c = DriverManager.getConnection(URL, "hms_test_user", required("HMS_MIGRATION_TEST_PASSWORD")); Statement s = c.createStatement()) {
            try (ResultSet r = s.executeQuery("SELECT current_database(), current_user, inet_server_port()")) {
                assertTrue(r.next()); assertEquals("hms_security_test", r.getString(1)); assertEquals("hms_test_user", r.getString(2)); assertEquals(5433, r.getInt(3));
            }
            c.setAutoCommit(false);
            UUID patient = UUID.randomUUID(), contact = UUID.randomUUID(), visit = UUID.randomUUID();
            try {
                try (PreparedStatement p = c.prepareStatement("INSERT INTO patient_registration(id,full_name) VALUES (?,?)")) { p.setObject(1, patient); p.setString(2, "Synthetic fixture"); p.executeUpdate(); }
                try (PreparedStatement p = c.prepareStatement("INSERT INTO patient_registration_details(patient_id,first_name,city) VALUES (?,?,?)")) { p.setObject(1, patient); p.setString(2, "Synthetic"); p.setString(3, "Test city"); p.executeUpdate(); }
                try (PreparedStatement p = c.prepareStatement("INSERT INTO patient_emergency_contacts(id,patient_id,contact_name,relationship,mobile) VALUES (?,?,?,?,?)")) { p.setObject(1, contact); p.setObject(2, patient); p.setString(3, "Synthetic contact"); p.setString(4, "Other"); p.setString(5, "0000000000"); p.executeUpdate(); }
                try (PreparedStatement p = c.prepareStatement("INSERT INTO patient_reported_history(patient_id,allergy_status,conditions) VALUES (?,'UNKNOWN',?)")) { p.setObject(1, patient); p.setString(2, "Synthetic history"); p.executeUpdate(); }
                try (PreparedStatement p = c.prepareStatement("INSERT INTO patient_visits(id,patient_id,visit_reason) VALUES (?,?,?)")) { p.setObject(1, visit); p.setObject(2, patient); p.setString(3, "Synthetic reason"); p.executeUpdate(); }
                try (PreparedStatement p = c.prepareStatement("SELECT d.city, h.conditions, v.visit_reason, e.contact_name FROM patient_registration_details d JOIN patient_reported_history h ON h.patient_id=d.patient_id JOIN patient_visits v ON v.patient_id=d.patient_id JOIN patient_emergency_contacts e ON e.patient_id=d.patient_id WHERE d.patient_id=?")) {
                    p.setObject(1, patient); try (ResultSet r=p.executeQuery()) { assertTrue(r.next()); assertEquals("Test city",r.getString(1)); assertEquals("Synthetic history",r.getString(2)); assertEquals("Synthetic reason",r.getString(3)); assertEquals("Synthetic contact",r.getString(4)); assertFalse(r.next()); }
                }
            } finally { c.rollback(); }
            try (PreparedStatement p=c.prepareStatement("SELECT count(*) FROM patient_registration WHERE id=?")) { p.setObject(1,patient); try(ResultSet r=p.executeQuery()) { assertTrue(r.next()); assertEquals(0,r.getInt(1)); } }
        }
    }
    private static void executeTemporaryMigration(Connection c,String name) throws java.io.IOException {
        var resource=new org.springframework.core.io.ClassPathResource("db/migration/"+name);
        String sql=new String(resource.getInputStream().readAllBytes(),java.nio.charset.StandardCharsets.UTF_8).replace("CREATE TABLE ","CREATE TEMP TABLE ");
        org.springframework.jdbc.datasource.init.ScriptUtils.executeSqlScript(c,new org.springframework.core.io.ByteArrayResource(sql.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
    }
    private static Set<String> names(Statement s, String sql) throws SQLException {
        Set<String> result = new HashSet<>(); try (ResultSet rs = s.executeQuery(sql)) { while (rs.next()) result.add(rs.getString(1)); } return result;
    }
}

