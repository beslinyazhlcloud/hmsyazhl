package com.careflow.hms.identity;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
public interface PermissionRepository extends JpaRepository<Permission,UUID> {}
