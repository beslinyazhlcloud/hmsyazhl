package com.careflow.hms.migration;

import static org.junit.jupiter.api.Assertions.*;
import java.nio.file.*;
import java.security.MessageDigest;
import java.sql.*;
import java.util.*;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;

/** Guarded one-time V4 migration for the named local application database only. */
@EnabledIfSystemProperty(named="hms.local.v4.migrate", matches="true")
class OneTimeLocalHmsV4MigrationTest {
 private static final String URL="jdbc:postgresql://localhost:5433/hms";
 @Test void migrateReviewedLocalV3ToV4() throws Exception {
  String user=System.getenv("HMS_ONE_TIME_DB_USER"), password=System.getenv("HMS_ONE_TIME_DB_PASSWORD");
  assertNotNull(user); assertNotNull(password);
  Path backup=Path.of("backups/hms_v3_before_v4_20261203_102847/hms.dump");
  assertTrue(Files.isRegularFile(backup));
  try(var in=Files.newInputStream(backup)) {
   var digest=MessageDigest.getInstance("SHA-256"); in.transferTo(new java.security.DigestOutputStream(java.io.OutputStream.nullOutputStream(),digest));
   assertEquals("44391db244d33acc4850e9d21f40293f8837011d14a7fa614bc3f9b62f7985b7",HexFormat.of().formatHex(digest.digest()),"Backup archive changed");
  }
  try(Connection c=DriverManager.getConnection(URL,user,password);Statement s=c.createStatement()) {
   try(ResultSet r=s.executeQuery("SELECT current_database(),inet_server_port(),host(inet_server_addr())")) {assertTrue(r.next());assertEquals("hms",r.getString(1));assertEquals(5433,r.getInt(2));assertTrue(List.of("127.0.0.1","::1","0:0:0:0:0:0:0:1").contains(r.getString(3)));}
   try(ResultSet r=s.executeQuery("SELECT version,success FROM flyway_schema_history WHERE version IS NOT NULL ORDER BY installed_rank")) {for(String v:List.of("1","2","3")){assertTrue(r.next());assertEquals(v,r.getString(1));assertTrue(r.getBoolean(2));}assertFalse(r.next(),"Unexpected migration history");}
   try(ResultSet r=s.executeQuery("SELECT count(*) FROM pg_tables WHERE schemaname='public' AND tablename IN ('patient_registration_details','patient_emergency_contacts','patient_reported_history','patient_visits')")){assertTrue(r.next());assertEquals(0,r.getInt(1),"V4 objects already exist");}
  }
  Flyway flyway=Flyway.configure().dataSource(URL,user,password).schemas("public").target("4").ignoreMigrationPatterns("*:pending").cleanDisabled(true).baselineOnMigrate(false).load();
  assertTrue(flyway.validateWithResult().validationSuccessful,"Migration checksums must validate");
  assertEquals(1,flyway.migrate().migrationsExecuted); assertTrue(flyway.validateWithResult().validationSuccessful);
  try(Connection c=DriverManager.getConnection(URL,user,password);Statement s=c.createStatement()) {
   try(ResultSet r=s.executeQuery("SELECT count(*) FROM flyway_schema_history WHERE version IN ('1','2','3','4') AND success AND checksum IS NOT NULL")){assertTrue(r.next());assertEquals(4,r.getInt(1));}
   try(ResultSet r=s.executeQuery("SELECT count(*) FROM pg_tables WHERE schemaname='public' AND tablename IN ('patient_registration_details','patient_emergency_contacts','patient_reported_history','patient_visits')")){assertTrue(r.next());assertEquals(4,r.getInt(1));}
   try(ResultSet r=s.executeQuery("SELECT count(*) FROM pg_constraint WHERE contype='f' AND conrelid IN ('patient_registration_details'::regclass,'patient_emergency_contacts'::regclass,'patient_reported_history'::regclass,'patient_visits'::regclass)")){assertTrue(r.next());assertEquals(4,r.getInt(1));}
  }
 }
}
