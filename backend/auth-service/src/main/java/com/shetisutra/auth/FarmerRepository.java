package com.shetisutra.auth;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FarmerRepository extends JpaRepository<Farmer, Long> {
  Optional<Farmer> findByPhone(String phone);
  boolean existsByPhone(String phone);
}
