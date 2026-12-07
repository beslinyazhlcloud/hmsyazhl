package com.careflow.hms.migration;

import static org.junit.jupiter.api.Assertions.*;
import java.sql.*;
import java.util.List;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;

/** Explicit one-time migration; never runs in the normal test suite. */
@EnabledIfSystemProperty(named="hms.local.empty.migrate", matches="true")
class OneTimeLocalHmsMigrationTest {
 private static final String URL="jdbc:postgresql://localhost:5433/hms";
 @Test void migrateOnlyEmptyLocalHms() throws Exception {
  String user=System.getenv("HMS_ONE_TIME_DB_USER"), password=System.getenv("HMS_ONE_TIME_DB_PASSWORD");
  assertNotNull(user); assertFalse(user.isBlank()); assertNotNull(password); assertFalse(password.isBlank());
  try(Connection c=DriverManager.getConnection(URL,user,password);Statement s=c.createStatement()) {
   try(ResultSet r=s.executeQuery("SELECT current_database(),inet_server_port(),host(inet_server_addr())")) {
    assertTrue(r.next()); assertEquals("hms",r.getString(1)); assertEquals(5433,r.getInt(2));
    assertTrue(List.of("127.0.0.1","::1","0:0:0:0:0:0:0:1").contains(r.getString(3)),"Database must be on loopback");
   }
   try(ResultSet r=s.executeQuery("SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg_toast%' AND c.relkind IN ('r','p','v','m','S','f')")) {
    assertTrue(r.next()); assertEquals(0,r.getInt(1),"Refusing a nonempty database");
   }
  }
  Flyway flyway=Flyway.configure().dataSource(URL,user,password).schemas("public").target("3").cleanDisabled(true).baselineOnMigrate(false).load();
  assertEquals(3,flyway.migrate().migrationsExecuted); assertTrue(flyway.validateWithResult().validationSuccessful);
  try(Connection c=DriverManager.getConnection(URL,user,password);Statement s=c.createStatement()) {
   try(ResultSet r=s.executeQuery("SELECT version,checksum,success FROM public.flyway_schema_history WHERE version IN ('1','2','3') ORDER BY installed_rank")) {
    for(String version:List.of("1","2","3")){assertTrue(r.next());assertEquals(version,r.getString(1));r.getInt(2);assertFalse(r.wasNull());assertTrue(r.getBoolean(3));}assertFalse(r.next());
   }
   try(ResultSet r=s.executeQuery("SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND ((table_name='permissions' AND column_name='name') OR (table_name='patient_registration' AND column_name IN ('id','full_name','date_of_birth','mobile','created_at')))")){assertTrue(r.next());assertEquals(6,r.getInt(1));}
   for(String table:List.of("users","roles","permissions","role_permissions")) try(ResultSet r=s.executeQuery("SELECT count(*) FROM public."+table)){assertTrue(r.next());assertEquals(0,r.getInt(1),table+" should be empty");}
  }
 }
}
