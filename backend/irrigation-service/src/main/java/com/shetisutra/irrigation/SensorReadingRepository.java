package com.shetisutra.irrigation;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SensorReadingRepository extends JpaRepository<SensorReading, Long> {
  Optional<SensorReading> findFirstByFarmerIdOrderByRecordedAtDesc(Long farmerId);
  List<SensorReading> findTop20ByFarmerIdOrderByRecordedAtDesc(Long farmerId);
}
