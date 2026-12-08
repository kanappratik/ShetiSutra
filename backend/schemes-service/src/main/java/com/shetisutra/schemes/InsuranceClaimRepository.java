package com.shetisutra.schemes;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InsuranceClaimRepository extends JpaRepository<InsuranceClaim, Long> {
  List<InsuranceClaim> findByFarmerIdOrderByUpdatedAtDesc(Long farmerId);
  Optional<InsuranceClaim> findByIdAndFarmerId(Long id, Long farmerId);
}
