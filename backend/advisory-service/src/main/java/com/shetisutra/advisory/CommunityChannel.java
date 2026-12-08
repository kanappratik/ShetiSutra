package com.shetisutra.advisory;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "community_channels")
public class CommunityChannel {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(nullable = false, unique = true, length = 64)
  private String slug;

  @Column(nullable = false, length = 80)
  private String name;

  @Column(nullable = false, length = 240)
  private String description;

  @Column(nullable = false, length = 48)
  private String category = "general";

  @Column(nullable = false)
  private Long createdById = 0L;

  @Column(nullable = false, length = 100)
  private String createdByName = "ShetiSutra";

  @Column(nullable = false, length = 24)
  private String createdByRole = "admin"; // admin | farmer

  private boolean pinned = false;

  private boolean locked = false;

  private boolean archived = false;

  @Column(nullable = false)
  private Instant createdAt = Instant.now();

  public Long getId() { return id; }
  public String getSlug() { return slug; }
  public void setSlug(String slug) { this.slug = slug; }
  public String getName() { return name; }
  public void setName(String name) { this.name = name; }
  public String getDescription() { return description; }
  public void setDescription(String description) { this.description = description; }
  public String getCategory() { return category; }
  public void setCategory(String category) { this.category = category; }
  public Long getCreatedById() { return createdById; }
  public void setCreatedById(Long createdById) { this.createdById = createdById; }
  public String getCreatedByName() { return createdByName; }
  public void setCreatedByName(String createdByName) { this.createdByName = createdByName; }
  public String getCreatedByRole() { return createdByRole; }
  public void setCreatedByRole(String createdByRole) { this.createdByRole = createdByRole; }
  public boolean isPinned() { return pinned; }
  public void setPinned(boolean pinned) { this.pinned = pinned; }
  public boolean isLocked() { return locked; }
  public void setLocked(boolean locked) { this.locked = locked; }
  public boolean isArchived() { return archived; }
  public void setArchived(boolean archived) { this.archived = archived; }
  public Instant getCreatedAt() { return createdAt; }
  public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
