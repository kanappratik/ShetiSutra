package com.shetisutra.auth;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/** Persistent log of every SMS, Email, and OTP notification sent to a farmer. */
@Entity
@Table(name = "notification_logs")
public class NotificationLog {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private Long farmerId;

  @Column(length = 20)
  private String phone;

  @Column(length = 120)
  private String email;

  @Column(nullable = false, length = 16)
  private String channel; // SMS | EMAIL | OTP

  @Column(nullable = false, length = 32)
  private String category; // OTP | FARM_UPDATE | WEATHER_ALERT | TASK_DUE | IRRIGATION

  @Column(length = 200)
  private String subject;

  @Column(nullable = false, length = 1500)
  private String message;

  @Column(nullable = false, length = 32)
  private String status; // SENT_LIVE | QUEUED_SANDBOX | FAILED

  @Column(length = 240)
  private String providerInfo;

  @Column(length = 120)
  private String dedupKey;

  @Column(nullable = false)
  private Instant createdAt = Instant.now();

  public Long getId() { return id; }
  public Long getFarmerId() { return farmerId; }
  public void setFarmerId(Long farmerId) { this.farmerId = farmerId; }
  public String getPhone() { return phone; }
  public void setPhone(String phone) { this.phone = phone; }
  public String getEmail() { return email; }
  public void setEmail(String email) { this.email = email; }
  public String getChannel() { return channel; }
  public void setChannel(String channel) { this.channel = channel; }
  public String getCategory() { return category; }
  public void setCategory(String category) { this.category = category; }
  public String getSubject() { return subject; }
  public void setSubject(String subject) { this.subject = subject; }
  public String getMessage() { return message; }
  public void setMessage(String message) {
    this.message = message != null && message.length() > 1490 ? message.substring(0, 1487) + "..." : message;
  }
  public String getStatus() { return status; }
  public void setStatus(String status) { this.status = status; }
  public String getProviderInfo() { return providerInfo; }
  public void setProviderInfo(String providerInfo) {
    this.providerInfo = providerInfo != null && providerInfo.length() > 235 ? providerInfo.substring(0, 232) + "..." : providerInfo;
  }
  public String getDedupKey() { return dedupKey; }
  public void setDedupKey(String dedupKey) {
    this.dedupKey = dedupKey != null && dedupKey.length() > 118 ? dedupKey.substring(0, 118) : dedupKey;
  }
  public Instant getCreatedAt() { return createdAt; }
  public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
