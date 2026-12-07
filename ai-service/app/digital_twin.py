from __future__ import annotations

from typing import Any

from app.predictive_ml import CROP_BASE_YIELD, run_predictive_suite


def simulate_farm_twin(
    base_crop: str,
    base_soil: str,
    base_irrigation: str,
    base_acres: float,
    water_source: str,
    sim_crop: str,
    sim_irrigation: str,
    fertilizer_strategy: str = "split_soil_card",
    planting_shift_days: int = 0,
    budget_inr: float = 40000.0,
) -> dict[str, Any]:
    """Run baseline vs scenario agronomic digital twin simulation."""
    baseline = run_predictive_suite(
        crop=base_crop,
        soil=base_soil,
        irrigation_method=base_irrigation,
        acres=base_acres,
    )
    scenario = run_predictive_suite(
        crop=sim_crop,
        soil=base_soil,
        irrigation_method=sim_irrigation,
        acres=base_acres,
    )

    base_water = baseline["waterBudget"]["weeklyNetIrrigationLiters"]
    sim_water = scenario["waterBudget"]["weeklyNetIrrigationLiters"]
    water_delta = base_water - sim_water

    fert_boost = 1.07 if fertilizer_strategy == "split_soil_card" else (0.98 if fertilizer_strategy == "organic_minimal" else 1.0)
    shift_note = (
        "On-time sowing preserves peak yield."
        if abs(planting_shift_days) <= 7
        else f"Shifting planting by {planting_shift_days:+d} days shifts harvest window accordingly and may alter heat/rain exposure."
    )

    sim_qtl = round(scenario["yieldPrediction"]["totalFarmEstimateQtl"] * fert_boost, 1)
    base_qtl = baseline["yieldPrediction"]["totalFarmEstimateQtl"]

    typical_cost_per_acre = {
        "onion": 32000,
        "tomato": 45000,
        "sugarcane": 58000,
        "soybean": 14000,
        "cotton": 24000,
        "wheat": 16000,
    }.get(sim_crop.lower(), 22000)
    est_total_cost = typical_cost_per_acre * max(0.25, base_acres)
    budget_status = (
        "Sufficient Budget"
        if budget_inr >= est_total_cost
        else f"Shortfall risk (~₹{round(est_total_cost - budget_inr):,} gap — consider lower-input rotation or PMKSY drip subsidy)"
    )

    return {
        "modelVersion": "DigitalTwin-Sim-v1.0",
        "dataSourceType": "Simulated Scenario Output (Estimates Only)",
        "twinRepresentation": {
            "cropZone": f"{sim_crop.title()} ({base_acres} acres, {base_soil.replace('_', ' ')})",
            "irrigationZone": f"{sim_irrigation.replace('_', ' ')} fed by {water_source.replace('_', ' ')}",
            "fertilizerStrategy": fertilizer_strategy,
            "plantingShiftDays": planting_shift_days,
        },
        "baseline": {
            "crop": base_crop,
            "irrigation": base_irrigation,
            "weeklyWaterLiters": base_water,
            "totalFarmYieldQtl": base_qtl,
            "diseaseRiskPct": baseline["riskPredictions"]["diseaseRiskPct"],
        },
        "simulated": {
            "crop": sim_crop,
            "irrigation": sim_irrigation,
            "weeklyWaterLiters": sim_water,
            "totalFarmYieldQtl": sim_qtl,
            "diseaseRiskPct": scenario["riskPredictions"]["diseaseRiskPct"],
        },
        "comparison": {
            "weeklyWaterSavedLiters": water_delta,
            "yieldComparisonNote": f"Baseline {base_qtl} qtl ({base_crop}) vs Simulated {sim_qtl} qtl ({sim_crop})",
            "budgetAssessment": budget_status,
            "plantingTimingNote": shift_note,
        },
    }
