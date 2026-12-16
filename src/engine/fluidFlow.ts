/**
 * MODULE 04: FLUID FLOW AND HYDRAULIC DESIGN ENGINE
 * Supports Pipeline Sizing, Centrifugal Pump Sizing, Minor Fittings, System Curves & NPSHa.
 */

import { CalculationEnvelope, IntermediateStep } from './types';

export interface FittingEntry {
  name: string;
  kFactor: number;
  quantity: number;
}

export interface FluidFlowInput {
  volumetricFlowM3S: number;
  pipeDiameterM: number;
  pipeLengthM: number;
  pipeRoughnessM: number; // e.g. Commercial steel = 0.000045 m
  fluidDensityKgM3: number;
  fluidViscosityPaS: number;
  vaporPressurePa: number;

  // Elevation & Pressures (SI)
  suctionPressurePa: number; // Vessel 1 surface pressure
  dischargePressurePa: number; // Vessel 2 surface pressure
  staticLiftM: number; // z2 - z1
  suctionStaticHeadM: number; // Liquid level above pump centerline (positive if flooded suction)
  suctionFrictionLossM: number; // Friction loss on suction side

  // Fittings
  fittings: FittingEntry[];

  // Pump performance
  pumpEfficiency: number; // 0 < eta <= 1
  motorEfficiency: number; // 0 < eta_m <= 1
  pumpShutoffHeadM?: number; // Optional parabolic pump curve H0 - a*Q^2
  pumpRatedFlowM3S?: number;
  pumpRatedHeadM?: number;
  pumpNPSHrM?: number; // Manufacturer-supplied NPSHr (optional)
}

export interface FluidFlowOutputs {
  velocityMS: number;
  reynoldsNumber: number;
  flowRegime: 'Laminar' | 'Transitional' | 'Turbulent';
  darcyFrictionFactor: number;
  majorHeadLossM: number;
  minorHeadLossM: number;
  totalFrictionLossM: number;
  pressureDropFrictionPa: number;
  totalDynamicHeadM: number;
  hydraulicPowerW: number;
  shaftPowerW: number;
  motorPowerW: number;
  npshAvailableM: number;
  cavitationMarginM: number | null;
  cavitationStatus: string;
  operatingPointFlowM3S: number | null;
  operatingPointHeadM: number | null;
  systemAndPumpCurves: Array<{
    flowM3S: number;
    systemHeadM: number;
    pumpHeadM: number | null;
  }>;
}

export function solveDarcyFrictionFactor(re: number, relRoughness: number): number {
  if (re <= 0) throw new Error('Reynolds number must be positive.');
  if (re < 2100) return 64 / re;
  // Haaland explicit seed followed by Colebrook-White Newton/fixed-point refinement
  let f = Math.pow(
    -1.8 * Math.log10(Math.pow(relRoughness / 3.7, 1.11) + 6.9 / re),
    -2
  );
  for (let i = 0; i < 20; i++) {
    const invSqrtF = -2.0 * Math.log10(relRoughness / 3.7 + 2.51 / (re * Math.sqrt(f)));
    const fNext = 1 / (invSqrtF * invSqrtF);
    if (Math.abs(fNext - f) < 1e-10) return fNext;
    f = fNext;
  }
  return f;
}

export function runFluidFlowDesign(input: FluidFlowInput): CalculationEnvelope<FluidFlowOutputs> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const g = 9.80665;

  if (input.volumetricFlowM3S <= 0) errors.push('Volumetric flowrate must be positive.');
  if (input.pipeDiameterM <= 0 || input.pipeLengthM <= 0) errors.push('Pipe diameter and length must be positive.');
  if (input.fluidDensityKgM3 <= 0 || input.fluidViscosityPaS <= 0) errors.push('Fluid density and viscosity must be positive.');
  if (input.pumpEfficiency <= 0 || input.pumpEfficiency > 1) errors.push('Pump efficiency must satisfy 0 < eta_p <= 1.');
  if (input.motorEfficiency <= 0 || input.motorEfficiency > 1) errors.push('Motor efficiency must satisfy 0 < eta_m <= 1.');

  if (errors.length > 0) {
    return {
      moduleId: 'fluid_flow',
      subMethod: 'Pipeline Hydraulics & Centrifugal Pump Sizing',
      status: 'failed',
      designLevel: 'preliminary',
      timestamp: new Date().toISOString(),
      inputsSI: { ...input },
      outputs: {} as FluidFlowOutputs,
      intermediateSteps: [],
      assumptions: [],
      limitations: [],
      warnings,
      errors,
      referenceIds: ['darcy_weisbach_pump'],
    };
  }

  const area = (Math.PI * input.pipeDiameterM * input.pipeDiameterM) / 4;
  const velocityMS = input.volumetricFlowM3S / area;
  const reynoldsNumber = (input.fluidDensityKgM3 * velocityMS * input.pipeDiameterM) / input.fluidViscosityPaS;
  const flowRegime: FluidFlowOutputs['flowRegime'] =
    reynoldsNumber < 2100 ? 'Laminar' : reynoldsNumber < 4000 ? 'Transitional' : 'Turbulent';

  if (flowRegime === 'Transitional') {
    warnings.push(`Flow is in the transitional regime (Re = ${reynoldsNumber.toFixed(0)}); friction factor exhibits higher uncertainty.`);
  }
  if (velocityMS > 4.5) {
    warnings.push(`High liquid velocity (${velocityMS.toFixed(2)} m/s > 4.5 m/s) increases erosion risk and friction loss; consider a larger pipe nominal diameter.`);
  }

  const relRoughness = input.pipeRoughnessM / input.pipeDiameterM;
  const darcyFrictionFactor = solveDarcyFrictionFactor(reynoldsNumber, relRoughness);

  const velHead = (velocityMS * velocityMS) / (2 * g);
  const majorHeadLossM = darcyFrictionFactor * (input.pipeLengthM / input.pipeDiameterM) * velHead;
  const sumK = input.fittings.reduce((acc, f) => acc + f.kFactor * f.quantity, 0);
  const minorHeadLossM = sumK * velHead;
  const totalFrictionLossM = majorHeadLossM + minorHeadLossM;
  const pressureDropFrictionPa = input.fluidDensityKgM3 * g * totalFrictionLossM;

  const pressureHeadDiffM = (input.dischargePressurePa - input.suctionPressurePa) / (input.fluidDensityKgM3 * g);
  const totalDynamicHeadM = Math.max(0, input.staticLiftM + pressureHeadDiffM + totalFrictionLossM);

  const hydraulicPowerW = input.fluidDensityKgM3 * g * input.volumetricFlowM3S * totalDynamicHeadM;
  const shaftPowerW = hydraulicPowerW / input.pumpEfficiency;
  const motorPowerW = shaftPowerW / input.motorEfficiency;

  const npshAvailableM =
    (input.suctionPressurePa - input.vaporPressurePa) / (input.fluidDensityKgM3 * g) +
    input.suctionStaticHeadM -
    input.suctionFrictionLossM;

  let cavitationMarginM: number | null = null;
  let cavitationStatus = 'Manufacturer NPSHr not supplied (provide NPSHr to verify margin)';
  if (input.pumpNPSHrM !== undefined && input.pumpNPSHrM > 0) {
    cavitationMarginM = npshAvailableM - input.pumpNPSHrM;
    if (cavitationMarginM < 0) {
      cavitationStatus = 'CRITICAL: Cavitation Risk (NPSHa < NPSHr)';
      warnings.push(`Cavitation risk: NPSHa (${npshAvailableM.toFixed(2)} m) is below manufacturer NPSHr (${input.pumpNPSHrM.toFixed(2)} m).`);
    } else if (cavitationMarginM < 1.0) {
      cavitationStatus = 'Marginal Margin (< 1.0 m above NPSHr)';
      warnings.push(`Low cavitation safety margin (${cavitationMarginM.toFixed(2)} m). Target >= 1.0 m.`);
    } else {
      cavitationStatus = 'Adequate Margin (NPSHa >= NPSHr + 1.0 m)';
    }
  }

  // Generate System Curve & Optional Pump Curve
  const hasPumpCurve =
    (input.pumpShutoffHeadM ?? 0) > 0 &&
    (input.pumpRatedFlowM3S ?? 0) > 0 &&
    (input.pumpRatedHeadM ?? 0) > 0 &&
    input.pumpShutoffHeadM! > input.pumpRatedHeadM!;

  const aPump = hasPumpCurve
    ? (input.pumpShutoffHeadM! - input.pumpRatedHeadM!) / (input.pumpRatedFlowM3S! * input.pumpRatedFlowM3S!)
    : 0;

  const evalSystemHead = (q: number): number => {
    if (q <= 1e-9) return Math.max(0, input.staticLiftM + pressureHeadDiffM);
    const v = q / area;
    const re = (input.fluidDensityKgM3 * v * input.pipeDiameterM) / input.fluidViscosityPaS;
    const f = solveDarcyFrictionFactor(re, relRoughness);
    const hf = (f * (input.pipeLengthM / input.pipeDiameterM) + sumK) * ((v * v) / (2 * g));
    return Math.max(0, input.staticLiftM + pressureHeadDiffM + hf);
  };

  const maxQ = Math.max(input.volumetricFlowM3S * 1.6, input.pumpRatedFlowM3S ? input.pumpRatedFlowM3S * 1.4 : 0);
  const systemAndPumpCurves: FluidFlowOutputs['systemAndPumpCurves'] = [];
  for (let i = 0; i <= 25; i++) {
    const q = (maxQ * i) / 25;
    const sysH = evalSystemHead(q);
    const pumpH = hasPumpCurve ? Math.max(0, input.pumpShutoffHeadM! - aPump * q * q) : null;
    systemAndPumpCurves.push({ flowM3S: q, systemHeadM: sysH, pumpHeadM: pumpH });
  }

  let operatingPointFlowM3S: number | null = null;
  let operatingPointHeadM: number | null = null;
  if (hasPumpCurve) {
    let lo = 1e-6;
    let hi = Math.sqrt(input.pumpShutoffHeadM! / aPump);
    if (input.pumpShutoffHeadM! > evalSystemHead(lo)) {
      for (let iter = 0; iter < 50; iter++) {
        const mid = 0.5 * (lo + hi);
        const diff = (input.pumpShutoffHeadM! - aPump * mid * mid) - evalSystemHead(mid);
        if (diff > 0) lo = mid;
        else hi = mid;
      }
      operatingPointFlowM3S = 0.5 * (lo + hi);
      operatingPointHeadM = evalSystemHead(operatingPointFlowM3S);
    } else {
      warnings.push('Pump shutoff head is below static system head; pump cannot overcome static lift/pressure.');
    }
  }

  const intermediateSteps: IntermediateStep[] = [
    {
      id: 'ff_re',
      label: 'Reynolds Number (Re)',
      equation: 'Re = rho * v * D / mu',
      substitution: `${input.fluidDensityKgM3} * ${velocityMS.toFixed(3)} * ${input.pipeDiameterM} / ${input.fluidViscosityPaS}`,
      value: reynoldsNumber,
      unit: '-',
    },
    {
      id: 'ff_f',
      label: 'Darcy Friction Factor (f)',
      equation: '1/sqrt(f) = -2*log10(eps/(3.7*D) + 2.51/(Re*sqrt(f)))',
      substitution: `Colebrook-White converged at eps/D = ${relRoughness.toExponential(2)}`,
      value: darcyFrictionFactor,
      unit: '-',
    },
    {
      id: 'ff_tdh',
      label: 'Total Dynamic Head (TDH)',
      equation: 'TDH = (z2 - z1) + (P2 - P1)/(rho*g) + h_f,major + h_f,minor',
      substitution: `${input.staticLiftM.toFixed(2)} + ${pressureHeadDiffM.toFixed(2)} + ${majorHeadLossM.toFixed(2)} + ${minorHeadLossM.toFixed(2)}`,
      value: totalDynamicHeadM,
      unit: 'm',
    },
    {
      id: 'ff_npsha',
      label: 'Available Net Positive Suction Head (NPSHa)',
      equation: 'NPSHa = (P_suction - P_vap)/(rho*g) + h_s - h_f,suction',
      substitution: `(${input.suctionPressurePa} - ${input.vaporPressurePa})/(${input.fluidDensityKgM3}*9.807) + ${input.suctionStaticHeadM} - ${input.suctionFrictionLossM}`,
      value: npshAvailableM,
      unit: 'm',
    },
  ];

  return {
    moduleId: 'fluid_flow',
    subMethod: 'Darcy-Weisbach & Centrifugal Pump System Analysis',
    status: warnings.length > 0 ? 'warning' : 'converged',
    designLevel: 'preliminary',
    timestamp: new Date().toISOString(),
    inputsSI: { ...input },
    outputs: {
      velocityMS,
      reynoldsNumber,
      flowRegime,
      darcyFrictionFactor,
      majorHeadLossM,
      minorHeadLossM,
      totalFrictionLossM,
      pressureDropFrictionPa,
      totalDynamicHeadM,
      hydraulicPowerW,
      shaftPowerW,
      motorPowerW,
      npshAvailableM,
      cavitationMarginM,
      cavitationStatus,
      operatingPointFlowM3S,
      operatingPointHeadM,
      systemAndPumpCurves,
    },
    intermediateSteps,
    assumptions: [
      'Incompressible steady-state single-phase Newtonian fluid',
      'Standard gravitational acceleration g = 9.80665 m/s²',
      'Crane TP-410 equivalent K-factor summation for fittings and valves',
    ],
    limitations: [
      'Water hammer / surge pressure transients and two-phase flashing are excluded',
      'Cavitation verification requires user-supplied manufacturer NPSHr curve',
    ],
    warnings,
    errors,
    referenceIds: ['darcy_weisbach_pump'],
  };
}
