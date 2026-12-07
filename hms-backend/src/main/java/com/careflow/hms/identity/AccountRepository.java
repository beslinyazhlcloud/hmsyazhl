package com.careflow.hms.identity;
import java.util.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
public interface AccountRepository extends JpaRepository<Account,UUID> {
 @Query("select distinct a from Account a left join fetch a.roles r left join fetch r.permissions where lower(a.username)=lower(:username)")
 Optional<Account> findForAuthentication(@Param("username") String username);
 boolean existsByUsernameIgnoreCase(String username);
 @Query("select count(a)>0 from Account a join a.roles r where r.name='SUPER_ADMIN'")
 boolean hasSuperAdmin();
}
