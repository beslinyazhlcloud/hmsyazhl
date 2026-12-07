package com.careflow.hms.identity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.*;

@Entity @Table(name="users")
public class Account {
 @Id private UUID id;
 @Column(nullable=false, length=100) private String username;
 @Column(name="password_hash",nullable=false) private String passwordHash;
 @Enumerated(EnumType.STRING) @Column(nullable=false) private AccountStatus status;
 @Column(name="created_at",nullable=false) private Instant createdAt;
 @Column(name="updated_at",nullable=false) private Instant updatedAt;
 @Version private long version;
 @Column(name="failed_login_attempts",nullable=false) private int failedLoginAttempts;
 @ManyToMany(fetch=FetchType.LAZY) @JoinTable(name="user_roles",joinColumns=@JoinColumn(name="user_id"),inverseJoinColumns=@JoinColumn(name="role_id"))
 private Set<Role> roles = new HashSet<>();
 protected Account() {}
 public Account(UUID id, String username, String passwordHash, Role role) {this.id=id;this.username=username;this.passwordHash=passwordHash;this.status=AccountStatus.ACTIVE;this.createdAt=Instant.now();this.updatedAt=createdAt;this.roles.add(role);}
 public UUID id(){return id;} public String username(){return username;} public String passwordHash(){return passwordHash;} public AccountStatus status(){return status;} public Set<Role> roles(){return Collections.unmodifiableSet(roles);}
}
