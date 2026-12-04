package com.shetisutra.finance;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LedgerRepository extends JpaRepository<LedgerEntry, Long> {
  List<LedgerEntry> findByFarmerIdOrderByOccurredOnDesc(Long farmerId);
  long countByFarmerId(Long farmerId);
}
