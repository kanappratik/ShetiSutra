package com.shetisutra.schemes;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(uniqueConstraints = @UniqueConstraint(columnNames = {"farmerId", "schemeId"}))
public class SavedScheme {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;
  private Long farmerId;
  private Long schemeId;

  public Long getId() { return id; }
  public Long getFarmerId() { return farmerId; }
  public void setFarmerId(Long farmerId) { this.farmerId = farmerId; }
  public Long getSchemeId() { return schemeId; }
  public void setSchemeId(Long schemeId) { this.schemeId = schemeId; }
}
