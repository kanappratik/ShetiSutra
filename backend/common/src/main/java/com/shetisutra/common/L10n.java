package com.shetisutra.common;

public record L10n(String en, String hi, String mr) {
  public static L10n of(String en, String hi, String mr) {
    return new L10n(en, hi, mr);
  }
}
