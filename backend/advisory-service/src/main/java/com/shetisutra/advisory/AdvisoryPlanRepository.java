package com.shetisutra.advisory;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AdvisoryPlanRepository extends JpaRepository<AdvisoryPlan, Long> {
  List<AdvisoryPlan> findTop20ByFarmerIdOrderByCreatedAtDesc(Long farmerId);
}
