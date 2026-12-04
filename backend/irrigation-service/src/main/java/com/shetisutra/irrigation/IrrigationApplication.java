package com.shetisutra.irrigation;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication(scanBasePackages = "com.shetisutra")
public class IrrigationApplication {
  public static void main(String[] args) {
    SpringApplication.run(IrrigationApplication.class, args);
  }
}
