package com.shetisutra.auth;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NotificationLogRepository extends JpaRepository<NotificationLog, Long> {
  List<NotificationLog> findTop25ByFarmerIdOrderByCreatedAtDesc(Long farmerId);
  boolean existsByFarmerIdAndDedupKey(Long farmerId, String dedupKey);
  void deleteByFarmerId(Long farmerId);
}
