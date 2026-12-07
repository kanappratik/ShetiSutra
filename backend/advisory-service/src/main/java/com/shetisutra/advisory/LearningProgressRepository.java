package com.shetisutra.advisory;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LearningProgressRepository extends JpaRepository<LearningProgress, Long> {
  List<LearningProgress> findByFarmerIdOrderByLastViewedAtDesc(Long farmerId);
  Optional<LearningProgress> findByFarmerIdAndLessonId(Long farmerId, String lessonId);
}
