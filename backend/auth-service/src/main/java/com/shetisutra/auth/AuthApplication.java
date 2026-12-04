package com.shetisutra.auth;

import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.security.crypto.password.PasswordEncoder;

@SpringBootApplication(scanBasePackages = "com.shetisutra")
public class AuthApplication {
  public static void main(String[] args) {
    SpringApplication.run(AuthApplication.class, args);
  }

  @Bean
  CommandLineRunner demoFarmer(FarmerRepository farmers, PasswordEncoder encoder) {
    return args -> {
      if (farmers.existsByPhone("9876543210")) {
        return;
      }
      Farmer farmer = new Farmer();
      farmer.setName("Aarav Patil");
      farmer.setPhone("9876543210");
      farmer.setPasswordHash(encoder.encode("farmer123"));
      farmer.setLanguage("mr");
      farmer.setState("Maharashtra");
      farmer.setDistrict("Pune");
      farmer.setVillage("Baramati");
      farmer.setLatitude(18.1517);
      farmer.setLongitude(74.5773);
      farmer.setFarmAreaAcres(3.5);
      farmer.setPrimaryCrop("onion");
      farmers.save(farmer);
    };
  }
}
