package com.shetisutra.advisory;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication(scanBasePackages = "com.shetisutra")
public class AdvisoryApplication {
  public static void main(String[] args) {
    SpringApplication.run(AdvisoryApplication.class, args);
  }
}
