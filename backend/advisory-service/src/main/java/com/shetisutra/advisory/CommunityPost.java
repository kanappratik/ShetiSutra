package com.shetisutra.advisory;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "community_posts")
public class CommunityPost {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(nullable = false, length = 64)
  private String channel = "general-farming";

  @Column(nullable = false)
  private Long farmerId;

  @Column(nullable = false, length = 100)
  private String authorName;

  @Column(nullable = false, length = 24)
  private String authorRole = "farmer"; // farmer | expert | admin

  @Column(length = 80)
  private String district;

  @Column(length = 48)
  private String crop;

  @Column(nullable = false, length = 180)
  private String title;

  @Column(nullable = false, length = 2500)
  private String content;

  @Column(columnDefinition = "TEXT")
  private String imageDataUrl;

  private int upvotes = 0;

  private boolean resolved = false;

  @Column(nullable = false)
  private Instant createdAt = Instant.now();

  public Long getId() { return id; }
  public String getChannel() { return channel; }
  public void setChannel(String channel) { this.channel = channel; }
  public Long getFarmerId() { return farmerId; }
  public void setFarmerId(Long farmerId) { this.farmerId = farmerId; }
  public String getAuthorName() { return authorName; }
  public void setAuthorName(String authorName) { this.authorName = authorName; }
  public String getAuthorRole() { return authorRole; }
  public void setAuthorRole(String authorRole) { this.authorRole = authorRole; }
  public String getDistrict() { return district; }
  public void setDistrict(String district) { this.district = district; }
  public String getCrop() { return crop; }
  public void setCrop(String crop) { this.crop = crop; }
  public String getTitle() { return title; }
  public void setTitle(String title) { this.title = title; }
  public String getContent() { return content; }
  public void setContent(String content) { this.content = content; }
  public String getImageDataUrl() { return imageDataUrl; }
  public void setImageDataUrl(String imageDataUrl) { this.imageDataUrl = imageDataUrl; }
  public int getUpvotes() { return upvotes; }
  public void setUpvotes(int upvotes) { this.upvotes = upvotes; }
  public boolean isResolved() { return resolved; }
  public void setResolved(boolean resolved) { this.resolved = resolved; }
  public Instant getCreatedAt() { return createdAt; }
  public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
