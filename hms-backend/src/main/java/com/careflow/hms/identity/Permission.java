package com.careflow.hms.identity;
import jakarta.persistence.*;
import java.util.UUID;
@Entity @Table(name="permissions")
public class Permission {
 @Id private UUID id;
 @Column(nullable=false,unique=true,length=100) private String name;
 private String description;
 protected Permission() {} public String name(){return name;}
}
