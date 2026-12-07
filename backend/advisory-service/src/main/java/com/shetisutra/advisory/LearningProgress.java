package com.shetisutra.advisory;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.Instant;

@Entity
@Table(
    name = "learning_progress",
    uniqueConstraints = @UniqueConstraint(columnNames = {"farmerId", "lessonId"}))
public class LearningProgress {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private Long farmerId;
  private String lessonId;
  private String status = "viewed"; // viewed | completed
  private boolean bookmarked = false;
  private Instant lastViewedAt = Instant.now();
  private Instant completedAt;

  public Long getId() { return id; }
  public Long getFarmerId() { return farmerId; }
  public void setFarmerId(Long farmerId) { this.farmerId = farmerId; }
  public String getLessonId() { return lessonId; }
  public void setLessonId(String lessonId) { this.lessonId = lessonId; }
  public String getStatus() { return status; }
  public void setStatus(String status) { this.status = status; }
  public boolean isBookmarked() { return bookmarked; }
  public void setBookmarked(boolean bookmarked) { this.bookmarked = bookmarked; }
  public Instant getLastViewedAt() { return lastViewedAt; }
  public void setLastViewedAt(Instant lastViewedAt) { this.lastViewedAt = lastViewedAt; }
  public Instant getCompletedAt() { return completedAt; }
  public void setCompletedAt(Instant completedAt) { this.completedAt = completedAt; }
}
