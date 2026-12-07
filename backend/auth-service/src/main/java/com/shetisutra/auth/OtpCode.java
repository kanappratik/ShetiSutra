package com.shetisutra.auth;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/** Database-backed OTP record for login verification and forgot-password recovery. */
@Entity
@Table(name = "otp_codes")
public class OtpCode {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(nullable = false, length = 120)
  private String identifier; // 10-digit phone or lowercase email

  @Column(nullable = false, length = 24)
  private String purpose; // LOGIN | RESET_PASSWORD

  @Column(nullable = false, length = 10)
  private String code;

  @Column(nullable = false)
  private Instant expiresAt;

  @Column(nullable = false)
  private int attempts = 0;

  @Column(nullable = false)
  private boolean consumed = false;

  @Column(nullable = false)
  private Instant createdAt = Instant.now();

  public Long getId() { return id; }
  public String getIdentifier() { return identifier; }
  public void setIdentifier(String identifier) { this.identifier = identifier; }
  public String getPurpose() { return purpose; }
  public void setPurpose(String purpose) { this.purpose = purpose; }
  public String getCode() { return code; }
  public void setCode(String code) { this.code = code; }
  public Instant getExpiresAt() { return expiresAt; }
  public void setExpiresAt(Instant expiresAt) { this.expiresAt = expiresAt; }
  public int getAttempts() { return attempts; }
  public void setAttempts(int attempts) { this.attempts = attempts; }
  public boolean isConsumed() { return consumed; }
  public void setConsumed(boolean consumed) { this.consumed = consumed; }
  public Instant getCreatedAt() { return createdAt; }
}
