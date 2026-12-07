package com.careflow.hms.identity;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

class BootstrapServiceTest {
 private final AccountRepository accounts=mock(AccountRepository.class);
 private final RoleRepository roles=mock(RoleRepository.class);
 private final PasswordEncoder encoder=mock(PasswordEncoder.class);
 private final JdbcTemplate jdbc=mock(JdbcTemplate.class);
 private final BootstrapService service=new BootstrapService(accounts,roles,encoder,jdbc);
 @Test void rejectsMissingUsername(){assertThrows(IllegalStateException.class,()->service.bootstrap("", "valid-test-password"));verifyNoInteractions(jdbc,accounts,roles);}
 @Test void rejectsMissingPassword(){assertThrows(IllegalStateException.class,()->service.bootstrap("user", ""));verifyNoInteractions(jdbc,accounts,roles);}
 @Test void rejectsInvalidConfiguration(){assertThrows(IllegalStateException.class,()->service.bootstrap("user", "short"));verifyNoInteractions(jdbc,accounts,roles);}
 @Test void rejectsMissingRole(){when(roles.findByName("SUPER_ADMIN")).thenReturn(Optional.empty());assertThrows(IllegalStateException.class,()->service.bootstrap("user","valid-test-password"));verify(accounts,never()).save(any());}
 @Test void refusesExistingOrdinaryAccount(){when(accounts.existsByUsernameIgnoreCase("user")).thenReturn(true);assertThrows(IllegalStateException.class,()->service.bootstrap("user","valid-test-password"));verify(accounts,never()).save(any());verifyNoInteractions(roles,encoder);}
 @Test void databaseFailureDoesNotContinue(){doThrow(new org.springframework.dao.DataAccessResourceFailureException("unavailable")).when(jdbc).execute(anyString());assertThrows(org.springframework.dao.DataAccessResourceFailureException.class,()->service.bootstrap("user","valid-test-password"));verifyNoInteractions(accounts,roles,encoder);}
}
