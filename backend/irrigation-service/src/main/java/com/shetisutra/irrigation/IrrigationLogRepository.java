package com.shetisutra.irrigation;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface IrrigationLogRepository extends JpaRepository<IrrigationLog, Long> {
  List<IrrigationLog> findTop30ByFarmerIdOrderByIrrigatedOnDescIdDesc(Long farmerId);
}
