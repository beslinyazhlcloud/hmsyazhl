package com.careflow.hms.migration;

import static org.junit.jupiter.api.Assertions.*;
import java.sql.*;
import java.util.*;
import com.careflow.hms.HmsApplication;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.WebApplicationType;

@EnabledIfSystemProperty(named="fresh.migration.test", matches="true")
class FreshFlywayTest {
 private static final String URL="jdbc:postgresql://localhost:5433/hms_flyway_fresh_test";
 @Test void migrateEmptyDedicatedDatabaseAndValidateApplication() throws Exception {
  String password=System.getenv("HMS_FRESH_TEST_PASSWORD");
  assertNotNull(password); assertFalse(password.isBlank());
  try(Connection c=DriverManager.getConnection(URL,"postgres",password);Statement s=c.createStatement()) {
   try(ResultSet r=s.executeQuery("SELECT current_database(),current_user,inet_server_port()")){assertTrue(r.next());assertEquals("hms_flyway_fresh_test",r.getString(1));assertEquals("postgres",r.getString(2));assertEquals(5433,r.getInt(3));}
   if (!Boolean.getBoolean("fresh.verify.existing")) try(ResultSet r=s.executeQuery("SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg_toast%' AND c.relkind IN ('r','p','v','m','S','f')")){assertTrue(r.next());assertEquals(0,r.getInt(1),"Refusing a nonempty database, including existing Flyway history");}
  }
  Flyway flyway=Flyway.configure().dataSource(URL,"postgres",password).schemas("public").target("3").cleanDisabled(true).baselineOnMigrate(false).load();
  if (!Boolean.getBoolean("fresh.verify.existing")) assertEquals(3,flyway.migrate().migrationsExecuted);
  assertTrue(flyway.validateWithResult().validationSuccessful);
  try(Connection c=DriverManager.getConnection(URL,"postgres",password);Statement s=c.createStatement()) {
   try(ResultSet r=s.executeQuery("SELECT version, checksum, success FROM public.flyway_schema_history WHERE version IN ('1','2','3') ORDER BY installed_rank")){for(String v:List.of("1","2","3")){assertTrue(r.next());assertEquals(v,r.getString(1));r.getInt(2);assertFalse(r.wasNull());assertTrue(r.getBoolean(3));}assertFalse(r.next());}
   try(ResultSet r=s.executeQuery("SELECT column_name, data_type, character_maximum_length, is_nullable FROM information_schema.columns WHERE table_schema='public' AND table_name='patient_registration' ORDER BY ordinal_position")) {
    for(String column:List.of("id","full_name","date_of_birth","mobile","created_at")){assertTrue(r.next());assertEquals(column,r.getString(1));}assertFalse(r.next());
   }
  }
  Map<String,Object> properties=new HashMap<>();properties.put("spring.datasource.url",URL);properties.put("spring.datasource.username","postgres");properties.put("spring.datasource.password",password);properties.put("spring.jpa.hibernate.ddl-auto","validate");properties.put("spring.flyway.enabled","false");properties.put("server.port","0");properties.put("logging.level.root","WARN");
  try(var context=new SpringApplicationBuilder(HmsApplication.class).web(WebApplicationType.SERVLET).initializers(app->app.getEnvironment().getPropertySources().addFirst(new org.springframework.core.env.MapPropertySource("freshTest",properties))).run()) {
   assertTrue(context.isActive()); assertEquals("validate",context.getEnvironment().getProperty("spring.jpa.hibernate.ddl-auto"));
  }
 }
}
