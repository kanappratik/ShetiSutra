package com.shetisutra.schemes;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SavedSchemeRepository extends JpaRepository<SavedScheme, Long> {
  List<SavedScheme> findByFarmerId(Long farmerId);
  Optional<SavedScheme> findByFarmerIdAndSchemeId(Long farmerId, Long schemeId);
}
