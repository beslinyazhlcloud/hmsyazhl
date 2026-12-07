package com.careflow.hms.migration;

import static org.junit.jupiter.api.Assertions.*;
import java.nio.file.*;
import java.security.MessageDigest;
import java.sql.*;
import java.util.*;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;

/** Guarded one-time V5 migration for the named local application database only. */
@EnabledIfSystemProperty(named="hms.local.v5.migrate", matches="true")
class OneTimeLocalHmsV5MigrationTest {
 private static final String URL="jdbc:postgresql://localhost:5433/hms";
 @Test void migrateReviewedLocalV4ToV5() throws Exception {
  String user=System.getenv("HMS_ONE_TIME_DB_USER"), password=System.getenv("HMS_ONE_TIME_DB_PASSWORD");
  assertNotNull(user); assertNotNull(password);
  Path backup=Path.of("backups/hms_v4_before_v5_20261203_120203/hms.dump");
  assertTrue(Files.isRegularFile(backup));
  try(var in=Files.newInputStream(backup)) {
   var digest=MessageDigest.getInstance("SHA-256"); in.transferTo(new java.security.DigestOutputStream(java.io.OutputStream.nullOutputStream(),digest));
   assertEquals("92031e53d1bd473211829f81a24fe3200c302d1f8222f75be075267edf99c322",HexFormat.of().formatHex(digest.digest()),"Backup archive changed");
  }
  try(Connection c=DriverManager.getConnection(URL,user,password);Statement s=c.createStatement()) {
   try(ResultSet r=s.executeQuery("SELECT current_database(),inet_server_port(),host(inet_server_addr())")) {assertTrue(r.next());assertEquals("hms",r.getString(1));assertEquals(5433,r.getInt(2));assertTrue(List.of("127.0.0.1","::1","0:0:0:0:0:0:0:1").contains(r.getString(3)));}
   try(ResultSet r=s.executeQuery("SELECT version,success FROM flyway_schema_history WHERE version IS NOT NULL ORDER BY installed_rank")) {for(String v:List.of("1","2","3","4")){assertTrue(r.next());assertEquals(v,r.getString(1));assertTrue(r.getBoolean(2));}assertFalse(r.next(),"Unexpected migration history");}
   try(ResultSet r=s.executeQuery("SELECT count(*) FROM pg_tables WHERE schemaname='public' AND tablename = 'appointments'")){assertTrue(r.next());assertEquals(0,r.getInt(1),"V5 objects already exist");}
  }
  Flyway flyway=Flyway.configure().dataSource(URL,user,password).schemas("public").target("5").ignoreMigrationPatterns("*:pending").cleanDisabled(true).baselineOnMigrate(false).load();
  assertTrue(flyway.validateWithResult().validationSuccessful,"Migration checksums must validate");
  assertEquals(1,flyway.migrate().migrationsExecuted); assertTrue(flyway.validateWithResult().validationSuccessful);
  try(Connection c=DriverManager.getConnection(URL,user,password);Statement s=c.createStatement()) {
   try(ResultSet r=s.executeQuery("SELECT count(*) FROM flyway_schema_history WHERE version IN ('1','2','3','4','5') AND success AND checksum IS NOT NULL")){assertTrue(r.next());assertEquals(5,r.getInt(1));}
   try(ResultSet r=s.executeQuery("SELECT count(*) FROM pg_tables WHERE schemaname='public' AND tablename = 'appointments'")){assertTrue(r.next());assertEquals(1,r.getInt(1));}
   try(ResultSet r=s.executeQuery("SELECT count(*) FROM pg_constraint WHERE contype='f' AND conrelid='appointments'::regclass")){assertTrue(r.next());assertEquals(3,r.getInt(1));}
  }
 }
}
