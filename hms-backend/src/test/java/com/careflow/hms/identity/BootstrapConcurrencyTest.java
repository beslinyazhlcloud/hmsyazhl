package com.careflow.hms.identity;

import static org.junit.jupiter.api.Assertions.*;
import java.sql.*;
import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@EnabledIfSystemProperty(named="migration.test",matches="true")
class BootstrapConcurrencyTest {
 @Autowired BootstrapService bootstrap;
 @Autowired JdbcTemplate jdbc;
 @Autowired javax.sql.DataSource dataSource;

 @Test void concurrentDifferentUsernamesCreateOnlyOneAdministrator() throws Exception {
  verifyConcurrentBootstrap(false);
 }

 @Test void concurrentSameUsernameCreatesOnlyOneAdministrator() throws Exception {
  verifyConcurrentBootstrap(true);
 }

 private void verifyConcurrentBootstrap(boolean sameUsername) throws Exception {
  assertEquals("hms_security_test",jdbc.queryForObject("select current_database()",String.class));
  assertEquals("hms_test_user",jdbc.queryForObject("select current_user",String.class));
  assertEquals(0,jdbc.queryForObject("select count(*) from users u join user_roles ur on u.id=ur.user_id join roles r on r.id=ur.role_id where r.name='SUPER_ADMIN'",Integer.class),"Dedicated test database must contain no administrators");
  String a="concurrency_"+UUID.randomUUID().toString().replace("-","");
  String b=sameUsername ? a : "concurrency_"+UUID.randomUUID().toString().replace("-","");
  UUID roleId=UUID.randomUUID();
  boolean createdRole=jdbc.queryForObject("select count(*) from roles where name='SUPER_ADMIN'",Integer.class)==0;
  if(createdRole) jdbc.update("insert into roles(id,name) values (?, 'SUPER_ADMIN')",roleId);
  ExecutorService pool=Executors.newFixedThreadPool(2);
  CountDownLatch ready=new CountDownLatch(2), start=new CountDownLatch(1);
  try {
   try(Connection lock=dataSource.getConnection(); Statement stmt=lock.createStatement()) {
    lock.setAutoCommit(false); stmt.execute("select pg_advisory_xact_lock(718338290)");
    Future<?> first=pool.submit(()->{ready.countDown();start.await();bootstrap.bootstrap(a,"test-password-first");return null;});
    Future<?> second=pool.submit(()->{ready.countDown();start.await();bootstrap.bootstrap(b,"test-password-second");return null;});
    assertTrue(ready.await(10,TimeUnit.SECONDS)); start.countDown();
    try {first.get(500,TimeUnit.MILLISECONDS);fail("Bootstrap should wait for the advisory lock");} catch(TimeoutException expected) { /* lock held by test */ }
    try {second.get(500,TimeUnit.MILLISECONDS);fail("Bootstrap should wait for the advisory lock");} catch(TimeoutException expected) { /* lock held by test */ }
    lock.commit(); first.get(15,TimeUnit.SECONDS);second.get(15,TimeUnit.SECONDS);
   }
   assertEquals(1,jdbc.queryForObject("select count(*) from users where username in (?,?)",Integer.class,a,b));
   assertEquals(1,jdbc.queryForObject("select count(*) from users u join user_roles ur on u.id=ur.user_id join roles r on r.id=ur.role_id where u.username in (?,?) and r.name='SUPER_ADMIN'",Integer.class,a,b));
  } finally {
   pool.shutdownNow(); pool.awaitTermination(20,TimeUnit.SECONDS);
   jdbc.update("delete from user_roles where user_id in (select id from users where username in (?,?))",a,b);
   jdbc.update("delete from users where username in (?,?)",a,b);
   if(createdRole) jdbc.update("delete from roles where id=? and not exists (select 1 from user_roles where role_id=?)",roleId,roleId);
  }
 }
}
