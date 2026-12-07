package com.shetisutra.auth;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FarmerDocumentRepository extends JpaRepository<FarmerDocument, Long> {
  List<FarmerDocument> findTop25ByFarmerIdOrderByCreatedAtDesc(Long farmerId);
  Optional<FarmerDocument> findByIdAndFarmerId(Long id, Long farmerId);
  long countByFarmerId(Long farmerId);
  void deleteByFarmerId(Long farmerId);
}
