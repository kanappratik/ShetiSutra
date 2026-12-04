package com.shetisutra.auth;

import com.shetisutra.common.ApiException;
import com.shetisutra.common.CurrentUser;
import com.shetisutra.common.JwtService;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class AuthService {
  private final FarmerRepository farmers;
  private final PasswordEncoder encoder;
  private final JwtService jwt;

  public AuthService(FarmerRepository farmers, PasswordEncoder encoder, JwtService jwt) {
    this.farmers = farmers;
    this.encoder = encoder;
    this.jwt = jwt;
  }

  public Map<String, Object> register(AuthController.RegisterRequest req) {
    if (farmers.existsByPhone(req.phone())) {
      throw new ApiException(HttpStatus.CONFLICT, "This phone number is already registered");
    }
    Farmer farmer = new Farmer();
    apply(farmer, req.name(), req.language(), req.state(), req.district(), req.village(),
        req.latitude(), req.longitude(), req.farmAreaAcres(), req.primaryCrop());
    farmer.setPhone(req.phone());
    farmer.setPasswordHash(encoder.encode(req.password()));
    return token(farmers.save(farmer));
  }

  public Map<String, Object> login(String phone, String password) {
    Farmer farmer = farmers.findByPhone(phone)
        .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Phone or password is incorrect"));
    if (!encoder.matches(password, farmer.getPasswordHash())) {
      throw new ApiException(HttpStatus.UNAUTHORIZED, "Phone or password is incorrect");
    }
    return token(farmer);
  }

  public Map<String, Object> me() {
    return view(required());
  }

  public Map<String, Object> update(AuthController.ProfileRequest req) {
    Farmer farmer = required();
    apply(farmer, req.name(), req.language(), req.state(), req.district(), req.village(),
        req.latitude(), req.longitude(), req.farmAreaAcres(), req.primaryCrop());
    return view(farmers.save(farmer));
  }

  private Farmer required() {
    return farmers.findById(CurrentUser.id())
        .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Sign in required"));
  }

  private void apply(Farmer farmer, String name, String language, String state, String district, String village,
      Double latitude, Double longitude, Double acres, String crop) {
    if (name != null && !name.isBlank()) farmer.setName(name.trim());
    if (language != null && !language.isBlank()) farmer.setLanguage(language);
    if (state != null && !state.isBlank()) farmer.setState(state);
    farmer.setDistrict(blankToNull(district));
    farmer.setVillage(blankToNull(village));
    if (latitude != null) farmer.setLatitude(latitude);
    if (longitude != null) farmer.setLongitude(longitude);
    if (acres != null) farmer.setFarmAreaAcres(acres);
    if (crop != null && !crop.isBlank()) farmer.setPrimaryCrop(crop);
  }

  private String blankToNull(String value) {
    return value == null || value.isBlank() ? null : value.trim();
  }

  private Map<String, Object> token(Farmer farmer) {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("token", jwt.generate(farmer.getId(), farmer.getPhone(), farmer.getName(), farmer.getLanguage()));
    body.put("farmer", view(farmer));
    return body;
  }

  public static Map<String, Object> view(Farmer farmer) {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("id", farmer.getId());
    body.put("name", farmer.getName());
    body.put("phone", farmer.getPhone());
    body.put("language", farmer.getLanguage());
    body.put("state", farmer.getState());
    body.put("district", farmer.getDistrict());
    body.put("village", farmer.getVillage());
    body.put("latitude", farmer.getLatitude());
    body.put("longitude", farmer.getLongitude());
    body.put("farmAreaAcres", farmer.getFarmAreaAcres());
    body.put("primaryCrop", farmer.getPrimaryCrop());
    return body;
  }
}
