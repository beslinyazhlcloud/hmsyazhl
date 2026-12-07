package com.careflow.hms.identity;
import static org.junit.jupiter.api.Assertions.*;
import java.time.*;
import org.junit.jupiter.api.Test;
class LoginLimitTest {
 @Test void boundedAttemptsAndWindow(){
  SessionController.LoginLimit limit=new SessionController.LoginLimit(Clock.fixed(Instant.EPOCH,ZoneOffset.UTC));
  for(int i=0;i<10;i++) assertTrue(limit.allow("client"));
  assertFalse(limit.allow("client"));
  assertTrue(limit.allow("other"));
 }
}
