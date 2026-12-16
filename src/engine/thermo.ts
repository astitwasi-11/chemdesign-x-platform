/**
 * Validated Chemical Component Property Database & Thermodynamic Engine.
 * Data sourced from Perry's Chemical Engineers' Handbook (8th/9th Ed.) &
 * NIST Chemistry WebBook / Poling, Prausnitz, O'Connell (5th Ed.).
 */

export type ThermoModelId =
  | 'raoults_ideal'
  | 'peng_robinson'
  | 'soave_redlich_kwong'
  | 'nrtl'
  | 'ideal_gas';

export interface ChemicalComponent {
  id: string;
  name: string;
  formula: string;
  cas: string;
  molarMassGPerMol: number; // g/mol
  tcK: number; // Critical temperature [K]
  pcBar: number; // Critical pressure [bar]
  acentricFactor: number; // Pitzer acentric factor [-]
  normalBoilingPointC: number; // [°C] at 101.325 kPa
  liquidDensityKgM3: number; // Saturated/ambient liquid density near 20-25°C [kg/m³]
  liquidCpJPerKgK: number; // Liquid Cp [J/(kg·K)]
  idealGasCpCoeffsJPerMolK: [number, number, number, number]; // A + B*T + C*T^2 + D*T^3 (T in K)
  liquidViscosityPaS: number; // Liquid dynamic viscosity near 20-25°C [Pa·s]
  liquidThermalCondWPerMK: number; // [W/(m·K)]
  deltaHvapNbpJPerMol: number; // Enthalpy of vaporization at normal boiling point [J/mol]
  // Antoine constants: log10(P_mmHg) = A - B / (T_C + C)
  antoine: {
    A: number;
    B: number;
    C: number;
    tMinC: number;
    tMaxC: number;
    source: string;
  };
  safety?: {
    flashPointC: number | null; // null if non-flammable
    lflVolPct: number | null;
    uflVolPct: number | null;
    autoIgnitionC: number | null;
    idlhPpm: number | null;
    nfpaHealth: number;
    nfpaFlammability: number;
    nfpaInstability: number;
  };
}

export const COMPONENT_DB: Record<string, ChemicalComponent> = {
  benzene: {
    id: 'benzene',
    name: 'Benzene',
    formula: 'C6H6',
    cas: '71-43-2',
    molarMassGPerMol: 78.1136,
    tcK: 562.05,
    pcBar: 48.95,
    acentricFactor: 0.2103,
    normalBoilingPointC: 80.1,
    liquidDensityKgM3: 876.5,
    liquidCpJPerKgK: 1740,
    idealGasCpCoeffsJPerMolK: [-33.917, 0.47436, -3.017e-4, 7.13e-8],
    liquidViscosityPaS: 0.000652,
    liquidThermalCondWPerMK: 0.144,
    deltaHvapNbpJPerMol: 30720,
    antoine: {
      A: 6.90565,
      B: 1211.033,
      C: 220.79,
      tMinC: 8,
      tMaxC: 103,
      source: 'NIST / Perry 8th Ed.',
    },
    safety: {
      flashPointC: -11,
      lflVolPct: 1.2,
      uflVolPct: 7.8,
      autoIgnitionC: 498,
      idlhPpm: 500,
      nfpaHealth: 2,
      nfpaFlammability: 3,
      nfpaInstability: 0,
    },
  },
  toluene: {
    id: 'toluene',
    name: 'Toluene',
    formula: 'C7H8',
    cas: '108-88-3',
    molarMassGPerMol: 92.1402,
    tcK: 591.75,
    pcBar: 41.08,
    acentricFactor: 0.264,
    normalBoilingPointC: 110.6,
    liquidDensityKgM3: 866.9,
    liquidCpJPerKgK: 1710,
    idealGasCpCoeffsJPerMolK: [-24.355, 0.51246, -2.765e-4, 4.91e-8],
    liquidViscosityPaS: 0.00059,
    liquidThermalCondWPerMK: 0.131,
    deltaHvapNbpJPerMol: 33180,
    antoine: {
      A: 6.95464,
      B: 1344.8,
      C: 219.482,
      tMinC: 6,
      tMaxC: 137,
      source: 'NIST / Perry 8th Ed.',
    },
    safety: {
      flashPointC: 4,
      lflVolPct: 1.1,
      uflVolPct: 7.1,
      autoIgnitionC: 480,
      idlhPpm: 500,
      nfpaHealth: 2,
      nfpaFlammability: 3,
      nfpaInstability: 0,
    },
  },
  water: {
    id: 'water',
    name: 'Water',
    formula: 'H2O',
    cas: '7732-18-5',
    molarMassGPerMol: 18.01528,
    tcK: 647.096,
    pcBar: 220.64,
    acentricFactor: 0.3449,
    normalBoilingPointC: 100.0,
    liquidDensityKgM3: 997.05,
    liquidCpJPerKgK: 4184,
    idealGasCpCoeffsJPerMolK: [32.243, 0.001924, 1.055e-5, -3.596e-9],
    liquidViscosityPaS: 0.00089,
    liquidThermalCondWPerMK: 0.607,
    deltaHvapNbpJPerMol: 40650,
    antoine: {
      A: 8.07131,
      B: 1730.63,
      C: 233.426,
      tMinC: 1,
      tMaxC: 100,
      source: 'Perry 8th Ed. / Lange',
    },
    safety: {
      flashPointC: null,
      lflVolPct: null,
      uflVolPct: null,
      autoIgnitionC: null,
      idlhPpm: null,
      nfpaHealth: 0,
      nfpaFlammability: 0,
      nfpaInstability: 0,
    },
  },
  methanol: {
    id: 'methanol',
    name: 'Methanol',
    formula: 'CH3OH',
    cas: '67-56-1',
    molarMassGPerMol: 32.0419,
    tcK: 512.64,
    pcBar: 80.97,
    acentricFactor: 0.5656,
    normalBoilingPointC: 64.7,
    liquidDensityKgM3: 791.8,
    liquidCpJPerKgK: 2530,
    idealGasCpCoeffsJPerMolK: [21.152, 0.07092, 2.587e-5, -2.852e-8],
    liquidViscosityPaS: 0.000593,
    liquidThermalCondWPerMK: 0.2,
    deltaHvapNbpJPerMol: 35210,
    antoine: {
      A: 8.08097,
      B: 1582.271,
      C: 239.726,
      tMinC: -14,
      tMaxC: 84,
      source: 'Perry 8th Ed.',
    },
    safety: {
      flashPointC: 11,
      lflVolPct: 6.0,
      uflVolPct: 36.0,
      autoIgnitionC: 464,
      idlhPpm: 6000,
      nfpaHealth: 1,
      nfpaFlammability: 3,
      nfpaInstability: 0,
    },
  },
  ethanol: {
    id: 'ethanol',
    name: 'Ethanol',
    formula: 'C2H5OH',
    cas: '64-17-5',
    molarMassGPerMol: 46.0684,
    tcK: 513.92,
    pcBar: 61.48,
    acentricFactor: 0.6436,
    normalBoilingPointC: 78.3,
    liquidDensityKgM3: 789.3,
    liquidCpJPerKgK: 2440,
    idealGasCpCoeffsJPerMolK: [9.014, 0.21407, -8.39e-5, 1.373e-9],
    liquidViscosityPaS: 0.00119,
    liquidThermalCondWPerMK: 0.167,
    deltaHvapNbpJPerMol: 38560,
    antoine: {
      A: 8.1122,
      B: 1592.864,
      C: 226.184,
      tMinC: -2,
      tMaxC: 100,
      source: 'Perry 8th Ed.',
    },
    safety: {
      flashPointC: 13,
      lflVolPct: 3.3,
      uflVolPct: 19.0,
      autoIgnitionC: 363,
      idlhPpm: 3300,
      nfpaHealth: 2,
      nfpaFlammability: 3,
      nfpaInstability: 0,
    },
  },
  acetone: {
    id: 'acetone',
    name: 'Acetone',
    formula: 'C3H6O',
    cas: '67-64-1',
    molarMassGPerMol: 58.0791,
    tcK: 508.1,
    pcBar: 47.0,
    acentricFactor: 0.3071,
    normalBoilingPointC: 56.1,
    liquidDensityKgM3: 784.5,
    liquidCpJPerKgK: 2180,
    idealGasCpCoeffsJPerMolK: [6.301, 0.2606, -1.253e-4, 2.038e-8],
    liquidViscosityPaS: 0.000325,
    liquidThermalCondWPerMK: 0.161,
    deltaHvapNbpJPerMol: 29100,
    antoine: {
      A: 7.11714,
      B: 1210.595,
      C: 229.664,
      tMinC: -12,
      tMaxC: 78,
      source: 'NIST / Perry 8th Ed.',
    },
    safety: {
      flashPointC: -20,
      lflVolPct: 2.5,
      uflVolPct: 12.8,
      autoIgnitionC: 465,
      idlhPpm: 2500,
      nfpaHealth: 1,
      nfpaFlammability: 3,
      nfpaInstability: 0,
    },
  },
  hexane: {
    id: 'hexane',
    name: 'n-Hexane',
    formula: 'C6H14',
    cas: '110-54-3',
    molarMassGPerMol: 86.1754,
    tcK: 507.6,
    pcBar: 30.25,
    acentricFactor: 0.3013,
    normalBoilingPointC: 68.7,
    liquidDensityKgM3: 659.4,
    liquidCpJPerKgK: 2270,
    idealGasCpCoeffsJPerMolK: [-4.413, 0.58197, -3.119e-4, 6.494e-8],
    liquidViscosityPaS: 0.000312,
    liquidThermalCondWPerMK: 0.12,
    deltaHvapNbpJPerMol: 28850,
    antoine: {
      A: 6.87776,
      B: 1171.53,
      C: 224.366,
      tMinC: -25,
      tMaxC: 92,
      source: 'NIST / Perry 8th Ed.',
    },
    safety: {
      flashPointC: -22,
      lflVolPct: 1.1,
      uflVolPct: 7.5,
      autoIgnitionC: 225,
      idlhPpm: 1100,
      nfpaHealth: 2,
      nfpaFlammability: 3,
      nfpaInstability: 0,
    },
  },
  heptane: {
    id: 'heptane',
    name: 'n-Heptane',
    formula: 'C7H16',
    cas: '142-82-5',
    molarMassGPerMol: 100.2019,
    tcK: 540.2,
    pcBar: 27.4,
    acentricFactor: 0.3495,
    normalBoilingPointC: 98.4,
    liquidDensityKgM3: 683.8,
    liquidCpJPerKgK: 2240,
    idealGasCpCoeffsJPerMolK: [-5.146, 0.67617, -3.651e-4, 7.658e-8],
    liquidViscosityPaS: 0.000409,
    liquidThermalCondWPerMK: 0.128,
    deltaHvapNbpJPerMol: 31770,
    antoine: {
      A: 6.89386,
      B: 1264.37,
      C: 216.64,
      tMinC: -2,
      tMaxC: 124,
      source: 'NIST / Perry 8th Ed.',
    },
    safety: {
      flashPointC: -4,
      lflVolPct: 1.05,
      uflVolPct: 6.7,
      autoIgnitionC: 204,
      idlhPpm: 750,
      nfpaHealth: 1,
      nfpaFlammability: 3,
      nfpaInstability: 0,
    },
  },
  methane: {
    id: 'methane',
    name: 'Methane',
    formula: 'CH4',
    cas: '74-82-8',
    molarMassGPerMol: 16.0425,
    tcK: 190.56,
    pcBar: 45.99,
    acentricFactor: 0.0114,
    normalBoilingPointC: -161.5,
    liquidDensityKgM3: 422.4,
    liquidCpJPerKgK: 3480,
    idealGasCpCoeffsJPerMolK: [19.251, 0.05213, 1.197e-5, -1.132e-8],
    liquidViscosityPaS: 0.000117,
    liquidThermalCondWPerMK: 0.184,
    deltaHvapNbpJPerMol: 8170,
    antoine: {
      A: 6.61184,
      B: 389.93,
      C: 266.0,
      tMinC: -181,
      tMaxC: -152,
      source: 'Perry 8th Ed.',
    },
    safety: {
      flashPointC: -188,
      lflVolPct: 5.0,
      uflVolPct: 15.0,
      autoIgnitionC: 537,
      idlhPpm: null,
      nfpaHealth: 1,
      nfpaFlammability: 4,
      nfpaInstability: 0,
    },
  },
  propane: {
    id: 'propane',
    name: 'Propane',
    formula: 'C3H8',
    cas: '74-98-6',
    molarMassGPerMol: 44.0956,
    tcK: 369.83,
    pcBar: 42.48,
    acentricFactor: 0.1523,
    normalBoilingPointC: -42.1,
    liquidDensityKgM3: 493.0,
    liquidCpJPerKgK: 2520,
    idealGasCpCoeffsJPerMolK: [-4.224, 0.30626, -1.586e-4, 3.215e-8],
    liquidViscosityPaS: 0.00011,
    liquidThermalCondWPerMK: 0.096,
    deltaHvapNbpJPerMol: 18770,
    antoine: {
      A: 6.80398,
      B: 803.81,
      C: 246.99,
      tMinC: -108,
      tMaxC: -25,
      source: 'Perry 8th Ed.',
    },
    safety: {
      flashPointC: -104,
      lflVolPct: 2.1,
      uflVolPct: 9.5,
      autoIgnitionC: 450,
      idlhPpm: 2100,
      nfpaHealth: 1,
      nfpaFlammability: 4,
      nfpaInstability: 0,
    },
  },
  butane: {
    id: 'butane',
    name: 'n-Butane',
    formula: 'C4H10',
    cas: '106-97-8',
    molarMassGPerMol: 58.1222,
    tcK: 425.12,
    pcBar: 37.96,
    acentricFactor: 0.2002,
    normalBoilingPointC: -0.5,
    liquidDensityKgM3: 573.0,
    liquidCpJPerKgK: 2420,
    idealGasCpCoeffsJPerMolK: [9.487, 0.3313, -1.108e-4, -2.822e-9],
    liquidViscosityPaS: 0.00017,
    liquidThermalCondWPerMK: 0.107,
    deltaHvapNbpJPerMol: 22440,
    antoine: {
      A: 6.80896,
      B: 935.86,
      C: 238.73,
      tMinC: -78,
      tMaxC: 19,
      source: 'Perry 8th Ed.',
    },
    safety: {
      flashPointC: -60,
      lflVolPct: 1.8,
      uflVolPct: 8.4,
      autoIgnitionC: 287,
      idlhPpm: null,
      nfpaHealth: 1,
      nfpaFlammability: 4,
      nfpaInstability: 0,
    },
  },
  nitrogen: {
    id: 'nitrogen',
    name: 'Nitrogen',
    formula: 'N2',
    cas: '7727-37-9',
    molarMassGPerMol: 28.0134,
    tcK: 126.19,
    pcBar: 33.96,
    acentricFactor: 0.0372,
    normalBoilingPointC: -195.8,
    liquidDensityKgM3: 806.1,
    liquidCpJPerKgK: 2040,
    idealGasCpCoeffsJPerMolK: [31.15, -0.01357, 2.68e-5, -1.168e-8],
    liquidViscosityPaS: 0.000158,
    liquidThermalCondWPerMK: 0.139,
    deltaHvapNbpJPerMol: 5560,
    antoine: {
      A: 6.49457,
      B: 255.68,
      C: 266.55,
      tMinC: -210,
      tMaxC: -183,
      source: 'Perry 8th Ed.',
    },
    safety: {
      flashPointC: null,
      lflVolPct: null,
      uflVolPct: null,
      autoIgnitionC: null,
      idlhPpm: null,
      nfpaHealth: 1,
      nfpaFlammability: 0,
      nfpaInstability: 0,
    },
  },
  co2: {
    id: 'co2',
    name: 'Carbon Dioxide',
    formula: 'CO2',
    cas: '124-38-9',
    molarMassGPerMol: 44.0095,
    tcK: 304.13,
    pcBar: 73.77,
    acentricFactor: 0.2239,
    normalBoilingPointC: -78.4,
    liquidDensityKgM3: 770.0,
    liquidCpJPerKgK: 2000,
    idealGasCpCoeffsJPerMolK: [19.795, 0.07344, -5.602e-5, 1.715e-8],
    liquidViscosityPaS: 0.00007,
    liquidThermalCondWPerMK: 0.085,
    deltaHvapNbpJPerMol: 16500,
    antoine: {
      A: 7.578,
      B: 861.82,
      C: 271.88,
      tMinC: -119,
      tMaxC: -56,
      source: 'NIST / Perry 8th Ed.',
    },
    safety: {
      flashPointC: null,
      lflVolPct: null,
      uflVolPct: null,
      autoIgnitionC: null,
      idlhPpm: 40000,
      nfpaHealth: 1,
      nfpaFlammability: 0,
      nfpaInstability: 0,
    },
  },
};

/**
 * Verified NRTL Binary Interaction Parameters (alpha_12, tau_12 = b12/T, tau_21 = b21/T with T in K)
 * Only enabled when verified parameters exist for the chosen pair.
 */
export interface NRTLBinaryPair {
  comp1: string;
  comp2: string;
  alpha: number;
  b12K: number; // (g12 - g22)/R [K]
  b21K: number; // (g21 - g11)/R [K]
  source: string;
}

export const NRTL_VERIFIED_PAIRS: NRTLBinaryPair[] = [
  {
    comp1: 'ethanol',
    comp2: 'water',
    alpha: 0.3,
    b12K: -55.169,
    b21K: 670.444,
    source: 'Gmehling & Onken, DECHEMA VLE Data Series (1 atm)',
  },
  {
    comp1: 'methanol',
    comp2: 'water',
    alpha: 0.297,
    b12K: -128.45,
    b21K: 423.81,
    source: 'Gmehling & Onken, DECHEMA VLE Data Series (1 atm)',
  },
];

export function findNRTLPair(compA: string, compB: string): NRTLBinaryPair | null {
  const direct = NRTL_VERIFIED_PAIRS.find((p) => p.comp1 === compA && p.comp2 === compB);
  if (direct) return direct;
  const reverse = NRTL_VERIFIED_PAIRS.find((p) => p.comp1 === compB && p.comp2 === compA);
  if (reverse) {
    return {
      comp1: compA,
      comp2: compB,
      alpha: reverse.alpha,
      b12K: reverse.b21K,
      b21K: reverse.b12K,
      source: reverse.source,
    };
  }
  return null;
}

/** Vapor pressure [Pa] from Antoine equation */
export function vaporPressurePa(comp: ChemicalComponent, tempK: number): { psatPa: number; outOfRange: boolean } {
  const tempC = tempK - 273.15;
  const { A, B, C, tMinC, tMaxC } = comp.antoine;
  if (tempC + C <= 1) {
    throw new Error(`Temperature ${tempC.toFixed(1)} °C is below Antoine singularity for ${comp.name}.`);
  }
  const log10PmmHg = A - B / (tempC + C);
  const pMmHg = Math.pow(10, log10PmmHg);
  const psatPa = pMmHg * (101325 / 760);
  const outOfRange = tempC < tMinC - 15 || tempC > tMaxC + 25;
  return { psatPa, outOfRange };
}

/** Bubble point temperature [K] for ideal Raoult's Law binary/multicomponent mixture at pressure P [Pa] */
export function bubblePointTemperatureK(
  components: ChemicalComponent[],
  moleFractions: number[],
  pressurePa: number,
  nrtlPair?: NRTLBinaryPair | null
): { tempK: number; kValues: number[]; outOfRangeWarning: boolean } {
  let tLow = 100;
  let tHigh = 650;
  let outOfRangeWarning = false;

  const evalSumY = (T: number): { sumY: number; kVals: number[]; warn: boolean } => {
    let warn = false;
    let gammas = components.map(() => 1.0);
    if (nrtlPair && components.length === 2) {
      const [g1, g2] = nrtlActivityCoeffs(moleFractions[0], T, nrtlPair);
      gammas = [g1, g2];
    }
    const kVals = components.map((c, idx) => {
      const vp = vaporPressurePa(c, T);
      if (vp.outOfRange) warn = true;
      return (gammas[idx] * vp.psatPa) / pressurePa;
    });
    const sumY = kVals.reduce((acc, k, idx) => acc + k * moleFractions[idx], 0);
    return { sumY, kVals, warn };
  };

  for (let i = 0; i < 60; i++) {
    const tMid = 0.5 * (tLow + tHigh);
    const { sumY } = evalSumY(tMid);
    if (Math.abs(sumY - 1.0) < 1e-6) {
      const res = evalSumY(tMid);
      return { tempK: tMid, kValues: res.kVals, outOfRangeWarning: res.warn };
    }
    if (sumY < 1.0) {
      tLow = tMid;
    } else {
      tHigh = tMid;
    }
  }
  const tFinal = 0.5 * (tLow + tHigh);
  const res = evalSumY(tFinal);
  outOfRangeWarning = res.warn;
  return { tempK: tFinal, kValues: res.kVals, outOfRangeWarning };
}

export function nrtlActivityCoeffs(x1: number, tempK: number, pair: NRTLBinaryPair): [number, number] {
  const x2 = 1 - x1;
  const tau12 = pair.b12K / tempK;
  const tau21 = pair.b21K / tempK;
  const G12 = Math.exp(-pair.alpha * tau12);
  const G21 = Math.exp(-pair.alpha * tau21);

  const term1A = tau21 * Math.pow(G21 / (x1 + x2 * G21), 2);
  const term1B = (tau12 * G12) / Math.pow(x2 + x1 * G12, 2);
  const lnGamma1 = x2 * x2 * (term1A + term1B);

  const term2A = tau12 * Math.pow(G12 / (x2 + x1 * G12), 2);
  const term2B = (tau21 * G21) / Math.pow(x1 + x2 * G21, 2);
  const lnGamma2 = x1 * x1 * (term2A + term2B);

  return [Math.exp(lnGamma1), Math.exp(lnGamma2)];
}

/**
 * Peng-Robinson Equation of State:
 * Solves cubic Z^3 - (1-B)Z^2 + (A - 3B^2 - 2B)Z - (AB - B^2 - B^3) = 0
 * Returns vapor & liquid compressibility factor Z and fugacity coefficient phi.
 */
export function pengRobinsonPure(
  comp: ChemicalComponent,
  tempK: number,
  pressurePa: number
): { zVapor: number; zLiquid: number; phiVapor: number; phiLiquid: number } {
  const R = 8.314462618; // J/(mol·K)
  const Pc = comp.pcBar * 1e5;
  const Tc = comp.tcK;
  const Tr = tempK / Tc;
  const w = comp.acentricFactor;
  const kappa = 0.37464 + 1.54226 * w - 0.26992 * w * w;
  const alpha = Math.pow(1 + kappa * (1 - Math.sqrt(Tr)), 2);

  const a = 0.45724 * ((R * R * Tc * Tc) / Pc) * alpha;
  const b = 0.0778 * ((R * Tc) / Pc);

  const A = (a * pressurePa) / (R * R * tempK * tempK);
  const B = (b * pressurePa) / (R * tempK);

  const roots = solveCubicRealRoots(
    -(1 - B),
    A - 3 * B * B - 2 * B,
    -(A * B - B * B - B * B * B)
  ).filter((z) => z > B);

  const zLiquid = Math.min(...roots);
  const zVapor = Math.max(...roots);

  const calcPhi = (Z: number): number => {
    const lnPhi =
      Z -
      1 -
      Math.log(Math.max(Z - B, 1e-12)) -
      (A / (2 * Math.SQRT2 * B)) *
        Math.log((Z + (1 + Math.SQRT2) * B) / Math.max(Z + (1 - Math.SQRT2) * B, 1e-12));
    return Math.exp(lnPhi);
  };

  return {
    zVapor,
    zLiquid,
    phiVapor: calcPhi(zVapor),
    phiLiquid: calcPhi(zLiquid),
  };
}

/** Real roots of x^3 + c2*x^2 + c1*x + c0 = 0 using Cardano/trigonometric formula */
function solveCubicRealRoots(c2: number, c1: number, c0: number): number[] {
  const p = c1 - (c2 * c2) / 3;
  const q = (2 * c2 * c2 * c2) / 27 - (c1 * c2) / 3 + c0;
  const disc = (q * q) / 4 + (p * p * p) / 27;
  if (disc > 1e-14) {
    const s = Math.sqrt(disc);
    const u = Math.cbrt(-q / 2 + s);
    const v = Math.cbrt(-q / 2 - s);
    return [u + v - c2 / 3];
  }
  const r = Math.sqrt(Math.max(-(p * p * p) / 27, 1e-18));
  const cosArg = Math.max(-1, Math.min(1, -q / (2 * r)));
  const phi = Math.acos(cosArg);
  const t = 2 * Math.cbrt(r);
  return [
    t * Math.cos(phi / 3) - c2 / 3,
    t * Math.cos((phi + 2 * Math.PI) / 3) - c2 / 3,
    t * Math.cos((phi + 4 * Math.PI) / 3) - c2 / 3,
  ];
}

export function idealGasEnthalpyJPerMol(comp: ChemicalComponent, tempK: number, refTempK = 298.15): number {
  const [a, b, c, d] = comp.idealGasCpCoeffsJPerMolK;
  const integral = (T: number) => a * T + (b / 2) * T * T + (c / 3) * T * T * T + (d / 4) * T * T * T * T;
  return integral(tempK) - integral(refTempK);
}

export function checkThermoApplicability(
  model: ThermoModelId,
  componentIds: string[],
  pressurePa: number
): { valid: boolean; reason?: string } {
  if (model === 'nrtl') {
    if (componentIds.length !== 2) {
      return { valid: false, reason: 'NRTL model in this environment requires a binary pair with verified parameters.' };
    }
    const pair = findNRTLPair(componentIds[0], componentIds[1]);
    if (!pair) {
      return {
        valid: false,
        reason: `Verified NRTL binary interaction parameters are unavailable for (${componentIds[0]} / ${componentIds[1]}). Currently verified pairs: Ethanol–Water and Methanol–Water.`,
      };
    }
    return { valid: true };
  }
  if (model === 'raoults_ideal' && pressurePa > 5e5) {
    return {
      valid: true,
      reason: 'Raoult’s Law loses accuracy above 5 bar due to vapor-phase non-ideality; consider Peng-Robinson.',
    };
  }
  return { valid: true };
}
