package com.shetisutra.weather;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ForecastSnapshotRepository extends JpaRepository<ForecastSnapshot, Long> {
  Optional<ForecastSnapshot> findFirstByFarmerIdOrderByCreatedAtDesc(Long farmerId);
}
