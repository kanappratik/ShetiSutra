package com.shetisutra.auth;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NotificationLogRepository extends JpaRepository<NotificationLog, Long> {
  List<NotificationLog> findTop25ByFarmerIdOrderByCreatedAtDesc(Long farmerId);
  void deleteByFarmerId(Long farmerId);
}
