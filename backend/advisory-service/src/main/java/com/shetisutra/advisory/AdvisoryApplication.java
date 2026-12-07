package com.shetisutra.advisory;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication(scanBasePackages = "com.shetisutra")
@EnableScheduling
public class AdvisoryApplication {
  public static void main(String[] args) {
    SpringApplication.run(AdvisoryApplication.class, args);
  }
}
