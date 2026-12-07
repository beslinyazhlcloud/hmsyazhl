package com.careflow.hms.migration;

import static org.junit.jupiter.api.Assertions.*;
import java.net.*;
import java.net.http.*;
import java.sql.*;
import java.util.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

/** Synthetic, fixture-scoped session smoke check for the named local development DB. */
@EnabledIfSystemProperty(named="hms.local.session.smoke",matches="true")
class OneTimeLocalHmsSessionSmokeTest {
 private final ObjectMapper json=new ObjectMapper();
 private HttpClient client(){return HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).connectTimeout(java.time.Duration.ofSeconds(5)).cookieHandler(new CookieManager(null,CookiePolicy.ACCEPT_ALL)).build();}
 private HttpResponse<String> request(HttpClient c,String method,String path,String body,String header,String token)throws Exception {
  var b=HttpRequest.newBuilder(URI.create("http://[::1]:5173"+path)).timeout(java.time.Duration.ofSeconds(8)).header("Content-Type","application/json");
  if(header!=null)b.header(header,token);
  return c.send(method.equals("GET")?b.GET().build():b.POST(HttpRequest.BodyPublishers.ofString(body)).build(),HttpResponse.BodyHandlers.ofString());
 }
 private String[] csrf(HttpClient c)throws Exception {var r=request(c,"GET","/api/v1/auth/csrf",null,null,null);assertEquals(200,r.statusCode());var j=json.readTree(r.body());return new String[]{j.get("headerName").asText(),j.get("token").asText()};}
 private void login(HttpClient c,String username,String password)throws Exception {var t=csrf(c);var r=request(c,"POST","/api/v1/auth/login",json.writeValueAsString(Map.of("username",username,"password",password)),t[0],t[1]);assertEquals(204,r.statusCode());}
 @Test void browserSessionProtocolUsingOnlySyntheticFixtures()throws Exception {
  String user=System.getenv("HMS_ONE_TIME_DB_USER"),password=System.getenv("HMS_ONE_TIME_DB_PASSWORD");assertNotNull(user);assertNotNull(password);
  UUID authorized=UUID.randomUUID(),denied=UUID.randomUUID();String marker="smoke-"+UUID.randomUUID(), secret=UUID.randomUUID().toString(); UUID[] patient={null};
  try(Connection c=DriverManager.getConnection("jdbc:postgresql://localhost:5433/hms",user,password)) {
   try(Statement s=c.createStatement();ResultSet r=s.executeQuery("SELECT current_database(),inet_server_port(),host(inet_server_addr())")){assertTrue(r.next());assertEquals("hms",r.getString(1));assertEquals(5433,r.getInt(2));assertTrue(List.of("127.0.0.1","::1","0:0:0:0:0:0:0:1").contains(r.getString(3)));}
   UUID role;try(Statement s=c.createStatement();ResultSet r=s.executeQuery("SELECT id FROM roles WHERE name='SUPER_ADMIN'")){assertTrue(r.next());role=r.getObject(1,UUID.class);assertFalse(r.next());}
   try {
    String hash=new BCryptPasswordEncoder().encode(secret);
    try(PreparedStatement p=c.prepareStatement("INSERT INTO users(id,username,password_hash,status) VALUES (?,?,?,'ACTIVE')")){for(UUID id:List.of(authorized,denied)){p.setObject(1,id);p.setString(2,"smoke_"+id);p.setString(3,hash);p.executeUpdate();}}
    try(PreparedStatement p=c.prepareStatement("INSERT INTO user_roles(user_id,role_id) VALUES (?,?)")){p.setObject(1,authorized);p.setObject(2,role);p.executeUpdate();}
    HttpClient allowed=client();login(allowed,"smoke_"+authorized,secret);var t=csrf(allowed);
    String body=json.writeValueAsString(Map.of("firstName",marker,"estimatedAge",20,"gender","Other","emergencyContacts",List.of(),"reportedHistory",Map.of("allergyStatus","UNKNOWN","allergies",List.of()),"visitReason","synthetic visit"));
    var created=request(allowed,"POST","/api/v1/patients/full",body,t[0],t[1]);assertEquals(201,created.statusCode());patient[0]=UUID.fromString(json.readValue(created.body(),String.class));
    var read=request(allowed,"GET","/api/v1/patients/"+patient[0]+"/full",null,null,null);assertEquals(200,read.statusCode());assertEquals(marker,json.readTree(read.body()).path("registration").path("firstName").asText());
    HttpClient without=client();login(without,"smoke_"+denied,secret);assertEquals(403,request(without,"GET","/api/v1/patients/"+patient[0]+"/full",null,null,null).statusCode());var deniedToken=csrf(without);assertEquals(403,request(without,"POST","/api/v1/patients/full",body,deniedToken[0],deniedToken[1]).statusCode());
   } finally {
    if(patient[0]==null)try(PreparedStatement p=c.prepareStatement("SELECT id FROM patient_registration WHERE full_name=?")){p.setString(1,marker);try(ResultSet r=p.executeQuery()){if(r.next())patient[0]=r.getObject(1,UUID.class);}}
    if(patient[0]!=null)for(String table:List.of("patient_visits","patient_reported_history","patient_emergency_contacts","patient_registration_details"))try(PreparedStatement p=c.prepareStatement("DELETE FROM "+table+" WHERE patient_id=?")){p.setObject(1,patient[0]);p.executeUpdate();}
    if(patient[0]!=null)try(PreparedStatement p=c.prepareStatement("DELETE FROM patient_registration WHERE id=? AND full_name=?")){p.setObject(1,patient[0]);p.setString(2,marker);p.executeUpdate();}
    try(PreparedStatement p=c.prepareStatement("DELETE FROM audit_logs WHERE actor_user_id IN (?,?)")){p.setObject(1,authorized);p.setObject(2,denied);p.executeUpdate();}
    try(PreparedStatement p=c.prepareStatement("DELETE FROM user_roles WHERE user_id=? AND role_id=?")){p.setObject(1,authorized);p.setObject(2,role);p.executeUpdate();}
    try(PreparedStatement p=c.prepareStatement("DELETE FROM users WHERE id IN (?,?)")){p.setObject(1,authorized);p.setObject(2,denied);p.executeUpdate();}
   }
  }
 }
}
