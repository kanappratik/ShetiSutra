package com.shetisutra.finance;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InventoryRepository extends JpaRepository<InventoryItem, Long> {
  List<InventoryItem> findByFarmerIdOrderByUpdatedAtDesc(Long farmerId);
  Optional<InventoryItem> findByIdAndFarmerId(Long id, Long farmerId);
}
