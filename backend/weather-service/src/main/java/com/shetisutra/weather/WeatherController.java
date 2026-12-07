package com.shetisutra.weather;

import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/weather")
public class WeatherController {
  private final WeatherService weather;

  public WeatherController(WeatherService weather) {
    this.weather = weather;
  }

  @GetMapping("/forecast")
  public Map<String, Object> forecast(
      @RequestParam(defaultValue = "18.1517") double latitude,
      @RequestParam(defaultValue = "74.5773") double longitude,
      @RequestParam(defaultValue = "onion") String crop) {
    return weather.forecast(latitude, longitude, crop);
  }

  @GetMapping("/search")
  public Map<String, Object> searchByLocation(
      @RequestParam String location,
      @RequestParam(defaultValue = "onion") String crop) {
    return weather.forecastByLocation(location, crop);
  }

  @GetMapping("/latest")
  public Map<String, Object> latest() {
    return weather.latest();
  }
}
