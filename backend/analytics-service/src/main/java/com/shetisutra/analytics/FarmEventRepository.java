package com.shetisutra.analytics;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FarmEventRepository extends JpaRepository<FarmEvent, Long> {
  List<FarmEvent> findTop50ByFarmerIdOrderByOccurredAtDesc(Long farmerId);
  long countByFarmerId(Long farmerId);
}
