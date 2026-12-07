package com.careflow.hms.identity;
import jakarta.persistence.*;
import java.util.*;
@Entity @Table(name="roles")
public class Role {
 @Id private UUID id;
 @Column(nullable=false,unique=true,length=100) private String name;
 private String description;
 @Column(name="system_defined",nullable=false) private boolean systemDefined;
 @Version private long version;
 @ManyToMany(fetch=FetchType.LAZY) @JoinTable(name="role_permissions",joinColumns=@JoinColumn(name="role_id"),inverseJoinColumns=@JoinColumn(name="permission_id"))
 private Set<Permission> permissions = new HashSet<>();
 protected Role() {} public String name(){return name;} public Set<Permission> permissions(){return Collections.unmodifiableSet(permissions);}
}
