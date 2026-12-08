package com.shetisutra.advisory;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "direct_messages")
public class DirectMessage {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(nullable = false)
  private Long senderId;

  @Column(nullable = false, length = 100)
  private String senderName;

  @Column(nullable = false)
  private Long recipientId;

  @Column(nullable = false, length = 100)
  private String recipientName;

  @Column(nullable = false, length = 2500)
  private String content;

  @Column(columnDefinition = "TEXT")
  private String imageDataUrl;

  @Column(nullable = false)
  private Instant createdAt = Instant.now();

  public Long getId() { return id; }
  public Long getSenderId() { return senderId; }
  public void setSenderId(Long senderId) { this.senderId = senderId; }
  public String getSenderName() { return senderName; }
  public void setSenderName(String senderName) { this.senderName = senderName; }
  public Long getRecipientId() { return recipientId; }
  public void setRecipientId(Long recipientId) { this.recipientId = recipientId; }
  public String getRecipientName() { return recipientName; }
  public void setRecipientName(String recipientName) { this.recipientName = recipientName; }
  public String getContent() { return content; }
  public void setContent(String content) { this.content = content; }
  public String getImageDataUrl() { return imageDataUrl; }
  public void setImageDataUrl(String imageDataUrl) { this.imageDataUrl = imageDataUrl; }
  public Instant getCreatedAt() { return createdAt; }
  public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
