package com.shetisutra.auth;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/** Dedicated Admin account entity authenticated with <person>@shetisutra.com & password. */
@Entity
@Table(name = "admin_users")
public class AdminAccount {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(nullable = false, length = 120)
  private String name;

  @Column(nullable = false, unique = true, length = 140)
  private String email; // Always <name>@shetisutra.com

  @Column(length = 140)
  private String notificationEmail; // Admin's own inbox to receive user deletion audits

  @Column(nullable = false)
  private String passwordHash;

  @Column(nullable = false)
  private Instant createdAt = Instant.now();

  public Long getId() { return id; }
  public String getName() { return name; }
  public void setName(String name) { this.name = name; }
  public String getEmail() { return email; }
  public void setEmail(String email) { this.email = email; }
  public String getNotificationEmail() { return notificationEmail; }
  public void setNotificationEmail(String notificationEmail) { this.notificationEmail = notificationEmail; }
  public String getPasswordHash() { return passwordHash; }
  public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }
  public Instant getCreatedAt() { return createdAt; }
  public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
