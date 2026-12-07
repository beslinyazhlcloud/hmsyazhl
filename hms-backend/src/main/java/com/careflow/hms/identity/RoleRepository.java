package com.careflow.hms.identity;
import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;
public interface RoleRepository extends JpaRepository<Role,UUID> { Optional<Role> findByName(String name); }
