/**
 * MODULE 06: INDUSTRIAL PROCESS SAFETY ENGINE
 * Supports:
 *  - Structured HAZOP Worksheet & Configurable 5x5 Risk Matrix
 *  - Operating Envelope & Chemical Hazard Evaluation
 *  - API 520 Preliminary Gas/Liquid Relief Orifice Sizing (screening only)
 *  - Pasquill-Gifford Gaussian Plume Dispersion Screening
 */

import { COMPONENT_DB } from './thermo';
import { CalculationEnvelope, IntermediateStep } from './types';

export type HazopGuideword =
  | 'NO / NONE'
  | 'MORE'
  | 'LESS'
  | 'AS WELL AS'
  | 'PART OF'
  | 'REVERSE'
  | 'OTHER THAN';

export interface HazopRow {
  id: string;
  node: string;
  designIntention: string;
  parameter: string;
  guideword: HazopGuideword;
  deviation: string;
  causes: string;
  consequences: string;
  safeguards: string;
  likelihood: 1 | 2 | 3 | 4 | 5;
  severity: 1 | 2 | 3 | 4 | 5;
  recommendations: string;
  actionOwner: string;
  actionStatus: 'Open' | 'In Review' | 'Closed';
}

export function evaluateRiskMatrix(likelihood: number, severity: number): {
  score: number;
  level: 'Low' | 'Medium' | 'High' | 'Critical';
} {
  const score = likelihood * severity;
  if (score >= 15) return { score, level: 'Critical' };
  if (score >= 8) return { score, level: 'High' };
  if (score >= 4) return { score, level: 'Medium' };
  return { score, level: 'Low' };
}

export interface ReliefSizingInput {
  phase: 'gas_vapor' | 'liquid';
  massFlowKgS: number;
  setPressurePa: number; // Gauge set pressure
  backPressurePa: number; // Absolute backpressure
  relievingTempK: number;
  molarMassGPerMol: number;
  compressibilityZ: number;
  heatCapacityRatioK: number; // Cp/Cv (~1.1 to 1.4)
  liquidDensityKgM3?: number;
  dischargeCoeffKd?: number; // Default 0.975 gas, 0.65 liquid
  overpressureFraction?: number; // Default 0.10 (10% accumulation)
}

export interface ReliefSizingOutputs {
  relievingPressurePaAbs: number;
  criticalPressureRatio: number;
  flowRegime: 'Critical (Choked)' | 'Subcritical' | 'Incompressible Liquid';
  orificeAreaM2: number;
  orificeAreaMm2: number;
  recommendedApiOrificeLetter: string;
  recommendedApiAreaMm2: number;
}

const API_526_ORIFICES: Array<{ letter: string; areaMm2: number }> = [
  { letter: 'D', areaMm2: 71 },
  { letter: 'E', areaMm2: 126 },
  { letter: 'F', areaMm2: 198 },
  { letter: 'G', areaMm2: 325 },
  { letter: 'H', areaMm2: 506 },
  { letter: 'J', areaMm2: 830 },
  { letter: 'K', areaMm2: 1186 },
  { letter: 'L', areaMm2: 1841 },
  { letter: 'M', areaMm2: 2323 },
  { letter: 'N', areaMm2: 2800 },
  { letter: 'P', areaMm2: 4116 },
  { letter: 'Q', areaMm2: 7129 },
  { letter: 'R', areaMm2: 10323 },
  { letter: 'T', areaMm2: 16774 },
];

export function runReliefSizing(input: ReliefSizingInput): CalculationEnvelope<ReliefSizingOutputs> {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (input.massFlowKgS <= 0) errors.push('Required relieving mass flowrate must be positive.');
  if (input.setPressurePa <= 0) errors.push('Set pressure (gauge) must be positive.');
  if (input.relievingTempK <= 100) errors.push('Relieving temperature must exceed 100 K.');

  if (errors.length > 0) {
    return {
      moduleId: 'safety',
      subMethod: 'API 520 Preliminary Relief Orifice Sizing',
      status: 'failed',
      designLevel: 'preliminary',
      timestamp: new Date().toISOString(),
      inputsSI: { ...input },
      outputs: {} as ReliefSizingOutputs,
      intermediateSteps: [],
      assumptions: [],
      limitations: [],
      warnings,
      errors,
      referenceIds: ['api_520_relief_and_gaussian'],
    };
  }

  const pAtm = 101325;
  const overpressure = input.overpressureFraction ?? 0.1;
  const p1Abs = input.setPressurePa * (1 + overpressure) + pAtm; // Pa abs
  const p1Kpa = p1Abs / 1000;
  const wKgH = input.massFlowKgS * 3600;

  let orificeAreaMm2 = 0;
  let flowRegime: ReliefSizingOutputs['flowRegime'] = 'Critical (Choked)';
  const k = input.heatCapacityRatioK;
  const criticalRatio = Math.pow(2 / (k + 1), k / (k - 1));

  if (input.phase === 'gas_vapor') {
    const kd = input.dischargeCoeffKd ?? 0.975;
    const kb = 1.0;
    const kc = 1.0;
    const pRatio = input.backPressurePa / p1Abs;
    if (pRatio > criticalRatio) {
      flowRegime = 'Subcritical';
      warnings.push('Subcritical backpressure detected (P_back / P1 > P_crit/P1); balanced-bellows or subcritical correction required.');
    }
    // API 520 SI formula: C = 0.03948 * sqrt(k * (2/(k+1))^((k+1)/(k-1))) for W in kg/h, P1 in kPa, A in mm^2
    const cCoeff = 0.03948 * Math.sqrt(k * Math.pow(2 / (k + 1), (k + 1) / (k - 1)));
    orificeAreaMm2 =
      wKgH /
      (cCoeff * kd * p1Kpa * kb * kc * Math.sqrt(input.molarMassGPerMol / (input.relievingTempK * input.compressibilityZ)));
  } else {
    flowRegime = 'Incompressible Liquid';
    const kd = input.dischargeCoeffKd ?? 0.65;
    const rho = input.liquidDensityKgM3 ?? 998;
    const dpKpa = Math.max(1, (p1Abs - input.backPressurePa) / 1000);
    const sg = rho / 999.0;
    const qLpm = (input.massFlowKgS / rho) * 60000;
    // API 520 liquid: A [mm^2] = 11.78 * Q[L/min] / (Kd * Kw * Kc * Kv) * sqrt(G / dP[kPa])
    orificeAreaMm2 = (11.78 * qLpm * Math.sqrt(sg / dpKpa)) / kd;
  }

  const selected =
    API_526_ORIFICES.find((o) => o.areaMm2 >= orificeAreaMm2) ??
    API_526_ORIFICES[API_526_ORIFICES.length - 1];

  if (orificeAreaMm2 > API_526_ORIFICES[API_526_ORIFICES.length - 1].areaMm2) {
    warnings.push('Required area exceeds largest single API 526 T-orifice; multiple parallel relief valves required.');
  }

  return {
    moduleId: 'safety',
    subMethod: 'API 520 Preliminary Relief Orifice Sizing (Screening Only)',
    status: 'warning',
    designLevel: 'preliminary',
    timestamp: new Date().toISOString(),
    inputsSI: { ...input },
    outputs: {
      relievingPressurePaAbs: p1Abs,
      criticalPressureRatio: criticalRatio,
      flowRegime,
      orificeAreaM2: orificeAreaMm2 * 1e-6,
      orificeAreaMm2,
      recommendedApiOrificeLetter: selected.letter,
      recommendedApiAreaMm2: selected.areaMm2,
    },
    intermediateSteps: [
      {
        id: 'rel_p1',
        label: 'Upstream Relieving Pressure (P1)',
        equation: 'P1 = P_set * (1 + overpressure) + P_atm',
        substitution: `${(input.setPressurePa / 1000).toFixed(1)} * ${(1 + overpressure).toFixed(2)} + 101.325`,
        value: p1Kpa,
        unit: 'kPa abs',
      },
      {
        id: 'rel_area',
        label: 'Calculated Required Orifice Area',
        equation: input.phase === 'gas_vapor' ? 'A = W / (C * Kd * P1 * sqrt(M / (T * Z)))' : 'A = 11.78 * Q * sqrt(SG / dP) / Kd',
        substitution: `Flow regime: ${flowRegime}`,
        value: orificeAreaMm2,
        unit: 'mm²',
      },
    ],
    assumptions: [
      'Preliminary screening per API 520 Part I ideal nozzle sizing equations',
      'Combination factor Kc = 1.0 (no rupture disk upstream) and Kb = 1.0',
    ],
    limitations: [
      'NOT A CERTIFIED RELIEF DESIGN: Final PSV sizing, two-phase DIERS flashing, and inlet line pressure drop (<3%) require licensed safety engineer review.',
    ],
    warnings: [
      ...warnings,
      'Preliminary screening output only — does not constitute a certified ASME Sec VIII / API 520 relief system design.',
    ],
    errors,
    referenceIds: ['api_520_relief_and_gaussian'],
  };
}

export interface DispersionInput {
  releaseRateKgS: number;
  windSpeedMS: number;
  releaseHeightM: number;
  stabilityClass: 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
  molarMassGPerMol: number;
  ambientTempK: number;
  thresholdPpm: number; // e.g., IDLH or ERPG-2
}

export interface DispersionOutputs {
  maxCenterlineConcMgM3: number;
  maxCenterlineConcPpm: number;
  distanceAtMaxM: number;
  hazardDistanceM: number | null;
  plumeProfile: Array<{
    distanceM: number;
    sigmaYM: number;
    sigmaZM: number;
    concMgM3: number;
    concPpm: number;
  }>;
}

/** Pasquill-Gifford rural dispersion coefficients (Martin 1976 / Crowl & Louvar Table 5-2) */
function pgSigmas(xM: number, cls: DispersionInput['stabilityClass']): { sy: number; sz: number } {
  const xKm = Math.max(0.01, xM / 1000);
  const table: Record<
    DispersionInput['stabilityClass'],
    { a: number; c: number; d: number; f: number }
  > = {
    A: { a: 213, c: 440.8, d: 1.941, f: 9.27 },
    B: { a: 156, c: 106.6, d: 1.149, f: 3.3 },
    C: { a: 104, c: 61.0, d: 0.911, f: 0 },
    D: { a: 68, c: 33.2, d: 0.725, f: -1.7 },
    E: { a: 50.5, c: 22.8, d: 0.678, f: -1.3 },
    F: { a: 34, c: 14.35, d: 0.74, f: -0.35 },
  };
  const p = table[cls];
  const sy = p.a * Math.pow(xKm, 0.894);
  const sz = p.c * Math.pow(xKm, p.d) + p.f;
  return { sy: Math.max(0.5, sy), sz: Math.max(0.5, sz) };
}

export function runGaussianDispersion(input: DispersionInput): CalculationEnvelope<DispersionOutputs> {
  const errors: string[] = [];
  if (input.releaseRateKgS <= 0) errors.push('Release mass rate must be positive.');
  if (input.windSpeedMS < 0.5) errors.push('Gaussian plume model breaks down for calm winds (< 0.5 m/s).');
  if (errors.length > 0) {
    return {
      moduleId: 'safety',
      subMethod: 'Pasquill-Gifford Gaussian Plume Screening',
      status: 'failed',
      designLevel: 'preliminary',
      timestamp: new Date().toISOString(),
      inputsSI: { ...input },
      outputs: {} as DispersionOutputs,
      intermediateSteps: [],
      assumptions: [],
      limitations: [],
      warnings: [],
      errors,
      referenceIds: ['api_520_relief_and_gaussian'],
    };
  }

  const molarVolumeM3Mol = (8.31446 * input.ambientTempK) / 101325;
  const distances = [50, 100, 150, 200, 300, 400, 500, 750, 1000, 1500, 2000, 3000, 5000];
  let maxMgM3 = 0;
  let maxPpm = 0;
  let distMax = distances[0];
  let hazardDistanceM: number | null = null;

  const plumeProfile = distances.map((x) => {
    const { sy, sz } = pgSigmas(x, input.stabilityClass);
    // Ground-level centerline concentration (z=0, y=0) with ground reflection
    const cKgM3 =
      (input.releaseRateKgS / (Math.PI * sy * sz * input.windSpeedMS)) *
      Math.exp(-0.5 * Math.pow(input.releaseHeightM / sz, 2));
    const concMgM3 = cKgM3 * 1e6;
    const concPpm = ((cKgM3 * 1000) / input.molarMassGPerMol) * molarVolumeM3Mol * 1e6;
    if (concMgM3 > maxMgM3) {
      maxMgM3 = concMgM3;
      maxPpm = concPpm;
      distMax = x;
    }
    if (concPpm >= input.thresholdPpm) {
      hazardDistanceM = x;
    }
    return { distanceM: x, sigmaYM: sy, sigmaZM: sz, concMgM3, concPpm };
  });

  return {
    moduleId: 'safety',
    subMethod: 'Pasquill-Gifford Gaussian Plume Dispersion (Screening)',
    status: 'warning',
    designLevel: 'preliminary',
    timestamp: new Date().toISOString(),
    inputsSI: { ...input },
    outputs: {
      maxCenterlineConcMgM3: maxMgM3,
      maxCenterlineConcPpm: maxPpm,
      distanceAtMaxM: distMax,
      hazardDistanceM,
      plumeProfile,
    },
    intermediateSteps: [
      {
        id: 'disp_max',
        label: 'Peak Ground-Level Centerline Concentration',
        equation: 'C(x,0,0) = Q_m / (pi * sigma_y * sigma_z * u) * exp(-H^2 / (2*sigma_z^2))',
        substitution: `Stability Class ${input.stabilityClass}, u = ${input.windSpeedMS} m/s, H = ${input.releaseHeightM} m`,
        value: maxPpm,
        unit: 'ppm',
      },
    ],
    assumptions: [
      'Continuous steady-state neutral-buoyancy point source over flat rural terrain',
      'Total ground reflection with no deposition or chemical decay',
    ],
    limitations: [
      'SCREENING ONLY: Invalid for dense-gas releases, pressurized aerosol jets, or urban building wakes.',
    ],
    warnings: [
      'Preliminary Gaussian screening output only; regulatory emergency planning requires validated dense-gas / CFD modeling.',
    ],
    errors: [],
    referenceIds: ['api_520_relief_and_gaussian'],
  };
}

export function evaluateComponentSafetyEnvelope(
  componentId: string,
  operatingTempC: number,
  operatingPressureBar: number,
  designMAWPBar: number,
  designMaxTempC: number
): Array<{ check: string; status: 'Pass' | 'Warning' | 'Exceedance'; detail: string }> {
  const comp = COMPONENT_DB[componentId];
  const checks: Array<{ check: string; status: 'Pass' | 'Warning' | 'Exceedance'; detail: string }> = [];

  if (operatingPressureBar > designMAWPBar) {
    checks.push({
      check: 'Pressure vs MAWP',
      status: 'Exceedance',
      detail: `Operating pressure (${operatingPressureBar.toFixed(2)} bar) exceeds vessel MAWP (${designMAWPBar.toFixed(2)} bar).`,
    });
  } else if (operatingPressureBar > designMAWPBar * 0.9) {
    checks.push({
      check: 'Pressure vs MAWP',
      status: 'Warning',
      detail: `Operating pressure is above 90% of MAWP (narrow relief margin).`,
    });
  } else {
    checks.push({
      check: 'Pressure vs MAWP',
      status: 'Pass',
      detail: `${operatingPressureBar.toFixed(2)} bar <= ${designMAWPBar.toFixed(2)} bar MAWP.`,
    });
  }

  if (operatingTempC > designMaxTempC) {
    checks.push({
      check: 'Temperature vs Design Limit',
      status: 'Exceedance',
      detail: `Operating temperature (${operatingTempC.toFixed(1)} °C) exceeds design temperature (${designMaxTempC.toFixed(1)} °C).`,
    });
  } else {
    checks.push({
      check: 'Temperature vs Design Limit',
      status: 'Pass',
      detail: `${operatingTempC.toFixed(1)} °C <= ${designMaxTempC.toFixed(1)} °C limit.`,
    });
  }

  if (comp?.safety) {
    if (comp.safety.flashPointC !== null && operatingTempC > comp.safety.flashPointC) {
      checks.push({
        check: 'Flammability / Flash Point',
        status: 'Warning',
        detail: `${comp.name} operating temperature (${operatingTempC.toFixed(1)} °C) exceeds closed-cup flash point (${comp.safety.flashPointC} °C); inerting / Class I Div 1 electrical area required if air ingress possible.`,
      });
    } else {
      checks.push({
        check: 'Flammability / Flash Point',
        status: 'Pass',
        detail: comp.safety.flashPointC === null ? `${comp.name} is non-flammable.` : `Below flash point (${comp.safety.flashPointC} °C).`,
      });
    }

    if (comp.safety.autoIgnitionC !== null && operatingTempC >= comp.safety.autoIgnitionC - 50) {
      checks.push({
        check: 'Auto-Ignition Margin',
        status: operatingTempC >= comp.safety.autoIgnitionC ? 'Exceedance' : 'Warning',
        detail: `Operating temperature approaches or exceeds ${comp.name} auto-ignition temperature (${comp.safety.autoIgnitionC} °C).`,
      });
    }
  }

  return checks;
}
