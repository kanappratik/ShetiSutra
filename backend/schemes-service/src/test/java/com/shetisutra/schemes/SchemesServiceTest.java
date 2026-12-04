package com.shetisutra.schemes;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class SchemesServiceTest {
  @Test
  void matchesStateAndCropFilters() {
    Scheme mh = new Scheme();
    mh.setCode("NAMO-SHETKARI");
    mh.setTitleEn("Namo Shetkari");
    mh.setState("Maharashtra");
    mh.setCrops("onion,cotton");
    mh.setCategory("income");

    assertTrue(SchemesService.matchesState(mh, "Maharashtra"));
    assertFalse(SchemesService.matchesState(mh, "Punjab"));
    assertTrue(SchemesService.matchesCrop(mh, "onion"));
    assertFalse(SchemesService.matchesCrop(mh, "wheat"));
    assertTrue(SchemesService.matchesQuery(mh, "namo"));
  }
}
