package com.shetisutra.advisory;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SoilTestRepository extends JpaRepository<SoilTestRecord, Long> {
  Optional<SoilTestRecord> findFirstByFarmerIdOrderByTestedAtDesc(Long farmerId);
  List<SoilTestRecord> findTop10ByFarmerIdOrderByTestedAtDesc(Long farmerId);
}
