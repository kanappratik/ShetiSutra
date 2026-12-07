package com.shetisutra.marketplace;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MandiPriceRepository extends JpaRepository<MandiPriceRecord, Long> {
  List<MandiPriceRecord> findTop30ByCropIgnoreCaseOrderByPriceDateDescIdDesc(String crop);
  List<MandiPriceRecord> findTop30ByOrderByPriceDateDescIdDesc();
}
