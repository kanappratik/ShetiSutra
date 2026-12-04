package com.shetisutra.marketplace;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CropListingRepository extends JpaRepository<CropListing, Long> {
  List<CropListing> findTop50ByOrderByCreatedAtDesc();
  long countByFarmerId(Long farmerId);
}
