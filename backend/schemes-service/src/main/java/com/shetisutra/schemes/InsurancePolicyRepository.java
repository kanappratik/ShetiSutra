package com.shetisutra.schemes;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InsurancePolicyRepository extends JpaRepository<InsurancePolicy, Long> {
  List<InsurancePolicy> findByFarmerIdOrderByCreatedAtDesc(Long farmerId);
  Optional<InsurancePolicy> findByIdAndFarmerId(Long id, Long farmerId);
}
