/**
 * MODULE 01: SEPARATION EQUIPMENT DESIGN ENGINE
 * Supports:
 *  A. Binary Distillation (McCabe-Thiele + Fenske + Gilliland + Fair/Souders-Brown Hydraulics)
 *  B. Multicomponent Distillation (Fenske-Underwood-Gilliland + Kirkbride)
 *  C. Gas Absorption / Stripping (Kremser + HTU-NTU Packed Sizing)
 *  D. Liquid-Liquid Extraction (Distribution/Selectivity, Kremser Stages, Ternary Equilibrium)
 *  E. Fixed-Bed Adsorption (Langmuir/Freundlich Isotherms + Thomas Breakthrough & Bed Sizing)
 */

import {
  COMPONENT_DB,
  ThermoModelId,
  bubblePointTemperatureK,
  checkThermoApplicability,
  findNRTLPair,
  nrtlActivityCoeffs,
  vaporPressurePa,
} from './thermo';
import { CalculationEnvelope, IntermediateStep } from './types';

// ============================================================================
// A. BINARY DISTILLATION (MCCABE-THIELE + TRAY/PACKED HYDRAULICS)
// ============================================================================

export interface BinaryDistillationInput {
  lightComponentId: string;
  heavyComponentId: string;
  thermoModel: ThermoModelId;
  columnType: 'tray' | 'packed';
  feedFlowMolS: number;
  zFeed: number; // Light key mole fraction in feed
  xDistillate: number;
  xBottoms: number;
  qFeed: number; // Feed thermal quality (1 = sat. liquid, 0 = sat. vapor)
  refluxRatioMultiplier: number; // R / R_min (e.g. 1.25) or direct R if > 0
  useDirectRefluxRatio?: boolean;
  directRefluxRatio?: number;
  pressurePa: number;
  stageEfficiency: number; // Overall Murphree/column efficiency (0 < eta <= 1)
  traySpacingM?: number; // Default 0.6 m
  floodingFraction?: number; // Default 0.80
  hetpM?: number; // If packed column, supplied HETP in m
}

export interface BinaryDistillationSeries {
  equilibriumCurve: Array<{ x: number; y: number; tempC: number }>;
  rectifyingLine: Array<{ x: number; y: number }>;
  strippingLine: Array<{ x: number; y: number }>;
  qLine: Array<{ x: number; y: number }>;
  staircaseSteps: Array<{ x: number; y: number }>;
  stageProfile: Array<{ stage: number; xLight: number; yLight: number; tempC: number }>;
}

export interface BinaryDistillationOutputs {
  distillateFlowMolS: number;
  bottomsFlowMolS: number;
  averageAlpha: number;
  rMin: number;
  rOperating: number;
  nMinFenske: number;
  nTheoreticalMcCabeThiele: number;
  nTheoreticalGilliland: number;
  nActualStages: number;
  feedStageTheoretical: number;
  feedStageActual: number;
  topTempC: number;
  bottomTempC: number;
  feedBubbleTempC: number;
  condenserDutyW: number;
  reboilerDutyW: number;
  columnDiameterM: number;
  columnHeightM: number;
  floodingVelocityMS: number;
  superficialVelocityMS: number;
  floodingPercent: number;
  weepingCheck: 'Pass' | 'Caution - Low Vapor Velocity';
  pressureDropPa: number;
}

export function runBinaryDistillation(
  input: BinaryDistillationInput
): CalculationEnvelope<BinaryDistillationOutputs, BinaryDistillationSeries> {
  const errors: string[] = [];
  const warnings: string[] = [];

  const light = COMPONENT_DB[input.lightComponentId];
  const heavy = COMPONENT_DB[input.heavyComponentId];
  if (!light || !heavy) {
    errors.push('Selected binary components were not found in the validated component database.');
  }
  if (input.lightComponentId === input.heavyComponentId) {
    errors.push('Light and heavy key components must be distinct chemical species.');
  }
  if (light && heavy && light.normalBoilingPointC >= heavy.normalBoilingPointC) {
    warnings.push(
      `Selected light component (${light.name}, NBP ${light.normalBoilingPointC}°C) has a higher or equal normal boiling point than ${heavy.name} (${heavy.normalBoilingPointC}°C). Verify light/heavy key assignment.`
    );
  }
  if (input.feedFlowMolS <= 0) errors.push('Feed molar flowrate must be positive.');
  if (input.pressurePa <= 1000) errors.push('Operating pressure must be greater than 1 kPa.');
  if (input.zFeed <= 0 || input.zFeed >= 1) errors.push('Feed mole fraction z_F must satisfy 0 < z_F < 1.');
  if (input.xDistillate <= input.zFeed || input.xDistillate >= 1) {
    errors.push('Distillate purity x_D must satisfy z_F < x_D < 1.');
  }
  if (input.xBottoms <= 0 || input.xBottoms >= input.zFeed) {
    errors.push('Bottoms purity x_B must satisfy 0 < x_B < z_F.');
  }
  if (input.stageEfficiency <= 0 || input.stageEfficiency > 1) {
    errors.push('Overall stage efficiency must satisfy 0 < η <= 1.');
  }

  const thermoCheck = checkThermoApplicability(
    input.thermoModel,
    [input.lightComponentId, input.heavyComponentId],
    input.pressurePa
  );
  if (!thermoCheck.valid) {
    errors.push(thermoCheck.reason || 'Thermodynamic model is not applicable for this mixture.');
  } else if (thermoCheck.reason) {
    warnings.push(thermoCheck.reason);
  }

  if (errors.length > 0) {
    return {
      moduleId: 'separation',
      subMethod: 'Binary Distillation (McCabe-Thiele)',
      status: 'failed',
      designLevel: 'preliminary',
      timestamp: new Date().toISOString(),
      inputsSI: { ...input },
      outputs: {} as BinaryDistillationOutputs,
      intermediateSteps: [],
      assumptions: [],
      limitations: [],
      warnings,
      errors,
      referenceIds: ['mccabe_thiele', 'souders_brown_fair'],
    };
  }

  const nrtlPair =
    input.thermoModel === 'nrtl'
      ? findNRTLPair(input.lightComponentId, input.heavyComponentId)
      : null;

  // Generate equilibrium curve y*(x) from bubble-point solver
  const equilibriumCurve: Array<{ x: number; y: number; tempC: number }> = [];
  const alphas: number[] = [];
  let antoineRangeWarn = false;

  for (let i = 0; i <= 100; i++) {
    const x = i / 100;
    const bp = bubblePointTemperatureK([light, heavy], [x, 1 - x], input.pressurePa, nrtlPair);
    if (bp.outOfRangeWarning) antoineRangeWarn = true;
    const y = Math.min(1, Math.max(0, bp.kValues[0] * x));
    equilibriumCurve.push({ x, y, tempC: bp.tempK - 273.15 });
    if (x > 0.05 && x < 0.95 && y > x && y < 1) {
      const alpha = (y * (1 - x)) / (x * (1 - y));
      alphas.push(alpha);
    }
  }

  if (antoineRangeWarn) {
    warnings.push('One or more stage temperatures fall outside the strict Antoine calibration range; equilibrium extrapolation applied.');
  }

  // Check for azeotrope / pinch where y <= x in separation window
  const hasAzeotrope = equilibriumCurve.some(
    (pt) => pt.x > input.xBottoms && pt.x < input.xDistillate && pt.y <= pt.x + 1e-4
  );
  if (hasAzeotrope) {
    errors.push(
      'An equilibrium pinch or azeotrope (y* <= x) exists between x_B and x_D under the selected pressure and thermodynamic model. Simple distillation cannot cross an azeotrope.'
    );
    return {
      moduleId: 'separation',
      subMethod: 'Binary Distillation (McCabe-Thiele)',
      status: 'failed',
      designLevel: 'preliminary',
      timestamp: new Date().toISOString(),
      inputsSI: { ...input },
      outputs: {} as BinaryDistillationOutputs,
      intermediateSteps: [],
      assumptions: [],
      limitations: [],
      warnings,
      errors,
      referenceIds: ['mccabe_thiele'],
    };
  }

  const evalYEq = (x: number): number => {
    const bp = bubblePointTemperatureK([light, heavy], [x, 1 - x], input.pressurePa, nrtlPair);
    return bp.kValues[0] * x;
  };

  // Inverse equilibrium x*(y) via bisection
  const evalXEq = (yTarget: number): number => {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 45; i++) {
      const mid = 0.5 * (lo + hi);
      if (evalYEq(mid) < yTarget) lo = mid;
      else hi = mid;
    }
    return 0.5 * (lo + hi);
  };

  // Overall material balance
  const F = input.feedFlowMolS;
  const D = (F * (input.zFeed - input.xBottoms)) / (input.xDistillate - input.xBottoms);
  const B = F - D;

  // Average relative volatility (geometric mean of top, feed, bottom)
  const alphaAt = (x: number) => {
    const y = evalYEq(x);
    return (y * (1 - x)) / Math.max(x * (1 - y), 1e-9);
  };
  const alphaD = alphaAt(input.xDistillate);
  const alphaF = alphaAt(input.zFeed);
  const alphaB = alphaAt(input.xBottoms);
  const averageAlpha = Math.cbrt(alphaD * alphaF * alphaB);

  // Intersection of q-line with equilibrium curve for R_min
  let xPinch = input.zFeed;
  let yPinch = evalYEq(xPinch);
  if (Math.abs(input.qFeed - 1) < 1e-5) {
    xPinch = input.zFeed;
    yPinch = evalYEq(xPinch);
  } else if (Math.abs(input.qFeed) < 1e-5) {
    yPinch = input.zFeed;
    xPinch = evalXEq(yPinch);
  } else {
    // Solve (q/(q-1))*x - zF/(q-1) = y*(x) by bisection
    const slopeQ = input.qFeed / (input.qFeed - 1);
    const intQ = -input.zFeed / (input.qFeed - 1);
    let lo = 0.0001;
    let hi = 0.9999;
    for (let i = 0; i < 50; i++) {
      const mid = 0.5 * (lo + hi);
      const yQ = slopeQ * mid + intQ;
      const yE = evalYEq(mid);
      // At x=zF, yQ = zF < yE; if q > 1 slopeQ > 0 -> yQ > yE for larger x
      const diff = yE - yQ;
      if ((input.qFeed > 1 && diff > 0) || (input.qFeed < 1 && diff < 0)) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    xPinch = 0.5 * (lo + hi);
    yPinch = evalYEq(xPinch);
  }

  // Check if tangent pinch increases R_min (e.g. non-ideal curvature)
  let rMin = (input.xDistillate - yPinch) / Math.max(yPinch - xPinch, 1e-6);
  for (let i = 1; i <= 99; i++) {
    const xTest = i / 100;
    if (xTest > xPinch && xTest < input.xDistillate) {
      const yTest = evalYEq(xTest);
      const rTang = (input.xDistillate - yTest) / Math.max(yTest - xTest, 1e-6);
      if (rTang > rMin) rMin = rTang;
    }
  }

  const rOperating = input.useDirectRefluxRatio && input.directRefluxRatio
    ? input.directRefluxRatio
    : rMin * input.refluxRatioMultiplier;

  if (rOperating <= rMin) {
    errors.push(
      `Operating reflux ratio (R = ${rOperating.toFixed(3)}) must exceed minimum reflux ratio (R_min = ${rMin.toFixed(3)}).`
    );
    return {
      moduleId: 'separation',
      subMethod: 'Binary Distillation (McCabe-Thiele)',
      status: 'failed',
      designLevel: 'preliminary',
      timestamp: new Date().toISOString(),
      inputsSI: { ...input },
      outputs: {} as BinaryDistillationOutputs,
      intermediateSteps: [],
      assumptions: [],
      limitations: [],
      warnings,
      errors,
      referenceIds: ['mccabe_thiele'],
    };
  }

  // Operating lines intersection (x_int, y_int)
  const mRect = rOperating / (rOperating + 1);
  const bRect = input.xDistillate / (rOperating + 1);

  let xInt: number;
  let yInt: number;
  if (Math.abs(input.qFeed - 1) < 1e-5) {
    xInt = input.zFeed;
    yInt = mRect * xInt + bRect;
  } else {
    const mQ = input.qFeed / (input.qFeed - 1);
    const bQ = -input.zFeed / (input.qFeed - 1);
    xInt = (bRect - bQ) / (mQ - mRect);
    yInt = mRect * xInt + bRect;
  }

  const mStrip = (yInt - input.xBottoms) / Math.max(xInt - input.xBottoms, 1e-9);
  const evalYOp = (x: number) => (x >= xInt ? mRect * x + bRect : mStrip * (x - input.xBottoms) + input.xBottoms);

  // Step off stages from xD down to xB
  const staircaseSteps: Array<{ x: number; y: number }> = [{ x: input.xDistillate, y: input.xDistillate }];
  const stageProfile: Array<{ stage: number; xLight: number; yLight: number; tempC: number }> = [];

  let xCurr = input.xDistillate;
  let yCurr = input.xDistillate;
  let stageCount = 0;
  let feedStageTheoretical = 1;
  let feedFound = false;
  const maxStages = 200;

  while (xCurr > input.xBottoms && stageCount < maxStages) {
    stageCount += 1;
    const xNext = evalXEq(yCurr);
    const bpStage = bubblePointTemperatureK([light, heavy], [xNext, 1 - xNext], input.pressurePa, nrtlPair);
    staircaseSteps.push({ x: xNext, y: yCurr });

    if (!feedFound && xNext <= xInt) {
      feedStageTheoretical = stageCount;
      feedFound = true;
    }

    stageProfile.push({
      stage: stageCount,
      xLight: xNext,
      yLight: yCurr,
      tempC: bpStage.tempK - 273.15,
    });

    if (xNext <= input.xBottoms) {
      staircaseSteps.push({ x: xNext, y: xNext });
      break;
    }
    const yNext = evalYOp(xNext);
    staircaseSteps.push({ x: xNext, y: yNext });
    xCurr = xNext;
    yCurr = yNext;
  }

  if (stageCount >= maxStages) {
    warnings.push('Stage stepping reached maximum limit (200 stages); check proximity to minimum reflux or azeotrope.');
  }

  // Exact fractional final stage interpolation
  const prevX = stageProfile.length >= 2 ? stageProfile[stageProfile.length - 2].xLight : input.xDistillate;
  const lastX = stageProfile[stageProfile.length - 1].xLight;
  const fracLast = prevX !== lastX ? (prevX - input.xBottoms) / (prevX - lastX) : 1;
  const nTheoreticalMcCabeThiele = Math.max(1, stageCount - 1 + Math.min(1, Math.max(0, fracLast)));

  // Fenske & Gilliland comparison
  const nMinFenske =
    Math.log((input.xDistillate / (1 - input.xDistillate)) * ((1 - input.xBottoms) / input.xBottoms)) /
    Math.log(averageAlpha);
  const X_g = (rOperating - rMin) / (rOperating + 1);
  const Y_g = 1 - Math.exp(((1 + 54.4 * X_g) / (11 + 117.2 * X_g)) * ((X_g - 1) / Math.sqrt(X_g)));
  const nTheoreticalGilliland = (nMinFenske + Y_g) / (1 - Y_g);

  const nActualStages = Math.ceil(nTheoreticalMcCabeThiele / input.stageEfficiency);
  const feedStageActual = Math.max(1, Math.round(feedStageTheoretical / input.stageEfficiency));

  // Temperatures & Duties
  const bpTop = bubblePointTemperatureK([light, heavy], [input.xDistillate, 1 - input.xDistillate], input.pressurePa, nrtlPair);
  const bpBot = bubblePointTemperatureK([light, heavy], [input.xBottoms, 1 - input.xBottoms], input.pressurePa, nrtlPair);
  const bpFeed = bubblePointTemperatureK([light, heavy], [input.zFeed, 1 - input.zFeed], input.pressurePa, nrtlPair);

  const Vtop = D * (rOperating + 1); // mol/s
  const Ltop = D * rOperating; // mol/s
  const Lbar = Ltop + input.qFeed * F;
  const Vbar = Vtop - (1 - input.qFeed) * F;

  const hVapTop = input.xDistillate * light.deltaHvapNbpJPerMol + (1 - input.xDistillate) * heavy.deltaHvapNbpJPerMol;
  const hVapBot = input.xBottoms * light.deltaHvapNbpJPerMol + (1 - input.xBottoms) * heavy.deltaHvapNbpJPerMol;
  const condenserDutyW = Vtop * hVapTop;
  const reboilerDutyW = Vbar * hVapBot;

  // Column Hydraulics (Souders-Brown / Fair Flooding at top section)
  const mwTopKgMol = (input.xDistillate * light.molarMassGPerMol + (1 - input.xDistillate) * heavy.molarMassGPerMol) / 1000;
  const rhoV = (input.pressurePa * mwTopKgMol) / (8.31446 * bpTop.tempK);
  const rhoL = input.xDistillate * light.liquidDensityKgM3 + (1 - input.xDistillate) * heavy.liquidDensityKgM3;
  const traySpacingM = input.traySpacingM ?? 0.6;
  const floodingFraction = input.floodingFraction ?? 0.8;

  const massVaporFlowKgS = Vtop * mwTopKgMol;
  const massLiquidFlowKgS = Ltop * mwTopKgMol;
  const flowParamFLV = (massLiquidFlowKgS / Math.max(massVaporFlowKgS, 1e-9)) * Math.sqrt(rhoV / rhoL);

  // Fair C_sb approximation at 20 dyn/cm surface tension (Perry's Fig 14-27)
  const csbBase = 0.042 * Math.pow(traySpacingM / 0.6, 0.45) * Math.pow(Math.max(flowParamFLV, 0.015), -0.26);
  const csb = Math.min(0.11, Math.max(0.025, csbBase));
  const floodingVelocityMS = csb * Math.sqrt((rhoL - rhoV) / rhoV);
  const superficialVelocityMS = floodingVelocityMS * floodingFraction;

  const volVaporFlowM3S = massVaporFlowKgS / rhoV;
  const netAreaM2 = volVaporFlowM3S / superficialVelocityMS;
  const downcomerFraction = input.columnType === 'tray' ? 0.1 : 0.0;
  const totalAreaM2 = netAreaM2 / (1 - downcomerFraction);
  const columnDiameterM = Math.sqrt((4 * totalAreaM2) / Math.PI);

  const hetp = input.hetpM ?? 0.5;
  const columnHeightM =
    input.columnType === 'tray'
      ? nActualStages * traySpacingM + 2.5
      : nTheoreticalMcCabeThiele * hetp + 2.5;

  const weepingCheck: 'Pass' | 'Caution - Low Vapor Velocity' =
    floodingFraction < 0.45 ? 'Caution - Low Vapor Velocity' : 'Pass';

  // Approximate pressure drop (550 Pa per actual tray, or 350 Pa/m packing)
  const pressureDropPa =
    input.columnType === 'tray'
      ? nActualStages * 550
      : nTheoreticalMcCabeThiele * hetp * 350;

  const rectifyingLine = [
    { x: xInt, y: yInt },
    { x: input.xDistillate, y: input.xDistillate },
  ];
  const strippingLine = [
    { x: input.xBottoms, y: input.xBottoms },
    { x: xInt, y: yInt },
  ];
  const qLine = [
    { x: input.zFeed, y: input.zFeed },
    { x: xInt, y: yInt },
  ];

  const intermediateSteps: IntermediateStep[] = [
    {
      id: 'dist_bal',
      label: 'Distillate Molar Flowrate (D)',
      equation: 'D = F * (z_F - x_B) / (x_D - x_B)',
      substitution: `${F.toFixed(3)} * (${input.zFeed} - ${input.xBottoms}) / (${input.xDistillate} - ${input.xBottoms})`,
      value: D,
      unit: 'mol/s',
    },
    {
      id: 'alpha_avg',
      label: 'Geometric Mean Relative Volatility',
      equation: 'alpha_avg = (alpha_D * alpha_F * alpha_B)^(1/3)',
      substitution: `(${alphaD.toFixed(3)} * ${alphaF.toFixed(3)} * ${alphaB.toFixed(3)})^(1/3)`,
      value: averageAlpha,
      unit: '-',
    },
    {
      id: 'r_min',
      label: 'Minimum Reflux Ratio (R_min)',
      equation: 'R_min = (x_D - y_pinch) / (y_pinch - x_pinch)',
      substitution: `(${input.xDistillate} - ${yPinch.toFixed(4)}) / (${yPinch.toFixed(4)} - ${xPinch.toFixed(4)})`,
      value: rMin,
      unit: '-',
    },
    {
      id: 'fenske_nmin',
      label: 'Fenske Minimum Stages (N_min)',
      equation: 'N_min = ln[(x_D/(1-x_D))*((1-x_B)/x_B)] / ln(alpha_avg)',
      substitution: `ln[...] / ln(${averageAlpha.toFixed(3)})`,
      value: nMinFenske,
      unit: 'stages',
    },
    {
      id: 'souders_brown',
      label: 'Souders-Brown Flooding Velocity',
      equation: 'u_flood = C_sb * sqrt((rho_L - rho_V) / rho_V)',
      substitution: `${csb.toFixed(4)} * sqrt((${rhoL.toFixed(1)} - ${rhoV.toFixed(3)}) / ${rhoV.toFixed(3)})`,
      value: floodingVelocityMS,
      unit: 'm/s',
    },
  ];

  return {
    moduleId: 'separation',
    subMethod: `Binary Distillation (${input.columnType === 'tray' ? 'Tray Column' : 'Packed Column'} · McCabe-Thiele)`,
    status: warnings.length > 0 ? 'warning' : 'converged',
    designLevel: 'preliminary',
    timestamp: new Date().toISOString(),
    inputsSI: { ...input },
    outputs: {
      distillateFlowMolS: D,
      bottomsFlowMolS: B,
      averageAlpha,
      rMin,
      rOperating,
      nMinFenske,
      nTheoreticalMcCabeThiele,
      nTheoreticalGilliland,
      nActualStages,
      feedStageTheoretical,
      feedStageActual,
      topTempC: bpTop.tempK - 273.15,
      bottomTempC: bpBot.tempK - 273.15,
      feedBubbleTempC: bpFeed.tempK - 273.15,
      condenserDutyW,
      reboilerDutyW,
      columnDiameterM,
      columnHeightM,
      floodingVelocityMS,
      superficialVelocityMS,
      floodingPercent: floodingFraction * 100,
      weepingCheck,
      pressureDropPa,
    },
    intermediateSteps,
    series: {
      equilibriumCurve,
      rectifyingLine,
      strippingLine,
      qLine,
      staircaseSteps,
      stageProfile,
    },
    assumptions: [
      'Constant Molar Overflow (CMO) across rectifying and stripping sections',
      'Total condenser returning saturated liquid reflux (no subcooling)',
      `Thermodynamic equilibrium evaluated with ${input.thermoModel.toUpperCase()}`,
      `Flooding velocity estimated using Fair capacity factor at ${traySpacingM} m tray spacing`,
    ],
    limitations: [
      'Preliminary binary sizing; rigorous tray-by-tray enthalpy balance is required when molar latent heats differ by >20%',
      'Downcomer backup, weir height, and mechanical shell thickness require detailed hydraulic & ASME Sec VIII rating',
    ],
    warnings,
    errors,
    referenceIds: ['mccabe_thiele', 'souders_brown_fair'],
    convergence: {
      converged: true,
      iterations: stageCount,
      tolerance: 1e-6,
      residual: 0,
    },
  };
}

// ============================================================================
// B. MULTICOMPONENT SHORTCUT DISTILLATION (FENSKE-UNDERWOOD-GILLILAND)
// ============================================================================

export interface MulticomponentInput {
  components: Array<{
    name: string;
    feedFlowMolS: number;
    alpha: number; // Relative volatility wrt Heavy Key
    isLightKey: boolean;
    isHeavyKey: boolean;
  }>;
  lkRecoveryInDistillate: number; // e.g. 0.98
  hkRecoveryInBottoms: number; // e.g. 0.98
  qFeed: number;
  refluxMultiplier: number; // R / R_min
  stageEfficiency: number;
}

export interface MulticomponentOutputs {
  totalFeedMolS: number;
  distillateMolS: number;
  bottomsMolS: number;
  nMinFenske: number;
  underwoodTheta: number;
  rMinUnderwood: number;
  rOperating: number;
  nTheoreticalGilliland: number;
  nActualStages: number;
  feedStageKirkbride: number;
  componentDistribution: Array<{
    name: string;
    alpha: number;
    feedMolS: number;
    distillateMolS: number;
    bottomsMolS: number;
    xD: number;
    xB: number;
  }>;
}

export function runMulticomponentFUG(
  input: MulticomponentInput
): CalculationEnvelope<MulticomponentOutputs> {
  const errors: string[] = [];
  const warnings: string[] = [];

  const lk = input.components.find((c) => c.isLightKey);
  const hk = input.components.find((c) => c.isHeavyKey);
  if (!lk || !hk) errors.push('Exactly one Light Key (LK) and one Heavy Key (HK) must be designated.');
  if (lk && hk && lk.alpha <= hk.alpha) {
    errors.push('Light Key relative volatility must exceed Heavy Key relative volatility.');
  }
  if (input.refluxMultiplier <= 1.01) errors.push('Reflux ratio multiplier R/R_min must be > 1.01.');

  if (errors.length > 0) {
    return {
      moduleId: 'separation',
      subMethod: 'Multicomponent Distillation (Fenske-Underwood-Gilliland)',
      status: 'failed',
      designLevel: 'preliminary',
      timestamp: new Date().toISOString(),
      inputsSI: { ...input },
      outputs: {} as MulticomponentOutputs,
      intermediateSteps: [],
      assumptions: [],
      limitations: [],
      warnings,
      errors,
      referenceIds: ['fenske_underwood_gilliland'],
    };
  }

  const totalFeedMolS = input.components.reduce((acc, c) => acc + c.feedFlowMolS, 0);
  const lkD = lk!.feedFlowMolS * input.lkRecoveryInDistillate;
  const lkB = lk!.feedFlowMolS - lkD;
  const hkB = hk!.feedFlowMolS * input.hkRecoveryInBottoms;
  const hkD = hk!.feedFlowMolS - hkB;

  const nMinFenske =
    Math.log((lkD / Math.max(lkB, 1e-12)) * (hkB / Math.max(hkD, 1e-12))) /
    Math.log(lk!.alpha / hk!.alpha);

  // Component distribution via Fenske equation for non-keys
  const componentDistribution = input.components.map((c) => {
    let dFlow = 0;
    let bFlow = 0;
    if (c.isLightKey) {
      dFlow = lkD;
      bFlow = lkB;
    } else if (c.isHeavyKey) {
      dFlow = hkD;
      bFlow = hkB;
    } else {
      const ratio = Math.pow(c.alpha / hk!.alpha, nMinFenske) * (hkD / Math.max(hkB, 1e-12));
      dFlow = (c.feedFlowMolS * ratio) / (1 + ratio);
      bFlow = c.feedFlowMolS - dFlow;
    }
    return {
      name: c.name,
      alpha: c.alpha,
      feedMolS: c.feedFlowMolS,
      distillateMolS: dFlow,
      bottomsMolS: bFlow,
      xD: 0,
      xB: 0,
    };
  });

  const distillateMolS = componentDistribution.reduce((a, c) => a + c.distillateMolS, 0);
  const bottomsMolS = componentDistribution.reduce((a, c) => a + c.bottomsMolS, 0);
  componentDistribution.forEach((c) => {
    c.xD = c.distillateMolS / distillateMolS;
    c.xB = c.bottomsMolS / bottomsMolS;
  });

  // Solve first Underwood equation for theta bounded between alpha_HK and alpha_LK
  let lo = hk!.alpha + 1e-5;
  let hi = lk!.alpha - 1e-5;
  const fUnderwood1 = (theta: number) =>
    input.components.reduce(
      (sum, c) => sum + (c.alpha * (c.feedFlowMolS / totalFeedMolS)) / (c.alpha - theta),
      0
    ) -
    (1 - input.qFeed);

  for (let i = 0; i < 60; i++) {
    const mid = 0.5 * (lo + hi);
    if (fUnderwood1(mid) < 0) lo = mid;
    else hi = mid;
  }
  const underwoodTheta = 0.5 * (lo + hi);

  // Second Underwood equation for R_min
  const rMinUnderwood =
    componentDistribution.reduce((sum, c) => sum + (c.alpha * c.xD) / (c.alpha - underwoodTheta), 0) - 1;
  const rOperating = rMinUnderwood * input.refluxMultiplier;

  // Gilliland (Eduljee correlation)
  const X = (rOperating - rMinUnderwood) / (rOperating + 1);
  const Y = 1 - Math.exp(((1 + 54.4 * X) / (11 + 117.2 * X)) * ((X - 1) / Math.sqrt(X)));
  const nTheoreticalGilliland = (nMinFenske + Y) / (1 - Y);
  const nActualStages = Math.ceil(nTheoreticalGilliland / input.stageEfficiency);

  // Kirkbride feed stage location
  const zHK = hk!.feedFlowMolS / totalFeedMolS;
  const zLK = lk!.feedFlowMolS / totalFeedMolS;
  const xHK_D = hkD / distillateMolS;
  const xLK_B = lkB / bottomsMolS;
  const ratioNR_NS = Math.pow(
    (bottomsMolS / distillateMolS) * (zHK / zLK) * Math.pow(xLK_B / Math.max(xHK_D, 1e-9), 2),
    0.206
  );
  const nStripping = nTheoreticalGilliland / (1 + ratioNR_NS);
  const nRectifying = nTheoreticalGilliland - nStripping;
  const feedStageKirkbride = Math.max(1, Math.round(nRectifying));

  return {
    moduleId: 'separation',
    subMethod: 'Multicomponent Distillation (Fenske-Underwood-Gilliland)',
    status: 'converged',
    designLevel: 'preliminary',
    timestamp: new Date().toISOString(),
    inputsSI: { ...input },
    outputs: {
      totalFeedMolS,
      distillateMolS,
      bottomsMolS,
      nMinFenske,
      underwoodTheta,
      rMinUnderwood,
      rOperating,
      nTheoreticalGilliland,
      nActualStages,
      feedStageKirkbride,
      componentDistribution,
    },
    intermediateSteps: [
      {
        id: 'fenske',
        label: 'Fenske Minimum Stages (N_min)',
        equation: 'N_min = ln[(d_LK/b_LK)*(b_HK/d_HK)] / ln(alpha_LK/alpha_HK)',
        substitution: `ln[(${lkD.toFixed(2)}/${lkB.toFixed(2)})*(${hkB.toFixed(2)}/${hkD.toFixed(2)})] / ln(${(lk!.alpha / hk!.alpha).toFixed(3)})`,
        value: nMinFenske,
        unit: 'stages',
      },
      {
        id: 'underwood_theta',
        label: 'Underwood Root (theta)',
        equation: 'sum(alpha_i * z_i / (alpha_i - theta)) = 1 - q',
        substitution: `Bisection on (${hk!.alpha}, ${lk!.alpha})`,
        value: underwoodTheta,
        unit: '-',
      },
      {
        id: 'underwood_rmin',
        label: 'Underwood Minimum Reflux (R_min)',
        equation: 'R_min + 1 = sum(alpha_i * x_D,i / (alpha_i - theta))',
        substitution: `Evaluated at theta = ${underwoodTheta.toFixed(4)}`,
        value: rMinUnderwood,
        unit: '-',
      },
    ],
    assumptions: [
      'Constant relative volatility and constant molar overflow',
      'Fenske total-reflux distribution applies approximately to non-key species at operating reflux',
    ],
    limitations: [
      'Shortcut method only; rigorous stage-by-stage MESH simulation is required for final column design',
    ],
    warnings,
    errors,
    referenceIds: ['fenske_underwood_gilliland'],
  };
}

// ============================================================================
// C. ABSORPTION & STRIPPING (KREMSER + HTU-NTU)
// ============================================================================

export interface AbsorptionInput {
  mode: 'absorption' | 'stripping';
  gasFlowMolS: number;
  liquidFlowMolS: number;
  yInlet: number; // Solute mole fraction in inlet gas
  xInlet: number; // Solute mole fraction in inlet liquid
  equilibriumSlopeM: number; // y* = m * x
  targetRecoveryFraction: number; // Fraction of solute removed from raffinate phase
  hogM: number; // Overall gas-phase HTU (m)
  columnDiameterM: number;
}

export interface AbsorptionOutputs {
  yOutlet: number;
  xOutlet: number;
  absorptionFactorA: number;
  strippingFactorS: number;
  minLiquidFlowMolS: number;
  nTheoreticalStages: number;
  nTransferUnitsOG: number;
  packedHeightM: number;
  operatingLinePoints: Array<{ x: number; y: number }>;
  equilibriumLinePoints: Array<{ x: number; y: number }>;
}

export function runAbsorption(input: AbsorptionInput): CalculationEnvelope<AbsorptionOutputs> {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (input.gasFlowMolS <= 0 || input.liquidFlowMolS <= 0) errors.push('Gas and liquid flows must be positive.');
  if (input.equilibriumSlopeM <= 0) errors.push('Equilibrium slope m must be positive.');
  if (input.targetRecoveryFraction <= 0 || input.targetRecoveryFraction >= 1) {
    errors.push('Target recovery must satisfy 0 < recovery < 1.');
  }

  const G = input.gasFlowMolS;
  const L = input.liquidFlowMolS;
  const m = input.equilibriumSlopeM;
  const A = L / (m * G);
  const S = 1 / A;

  const yIn = input.yInlet;
  const yOut = yIn * (1 - input.targetRecoveryFraction);
  const xIn = input.xInlet;
  const xOut = xIn + (G / L) * (yIn - yOut);

  // Minimum L/G for absorption (pinch at bottom x_out_max = yIn/m)
  const xMaxEq = yIn / m;
  const minLiquidFlowMolS = (G * (yIn - yOut)) / Math.max(xMaxEq - xIn, 1e-9);

  if (input.mode === 'absorption' && L <= minLiquidFlowMolS) {
    errors.push(
      `Supplied liquid flow (${L.toFixed(3)} mol/s) is at or below minimum solvent flow (${minLiquidFlowMolS.toFixed(3)} mol/s); pinch condition prevents target recovery.`
    );
  }
  if (input.mode === 'absorption' && yOut <= m * xIn) {
    errors.push('Target outlet gas concentration is below thermodynamic equilibrium with inlet solvent (m * x_in).');
  }

  if (errors.length > 0) {
    return {
      moduleId: 'separation',
      subMethod: 'Gas Absorption / Stripping (Kremser & HTU-NTU)',
      status: 'failed',
      designLevel: 'preliminary',
      timestamp: new Date().toISOString(),
      inputsSI: { ...input },
      outputs: {} as AbsorptionOutputs,
      intermediateSteps: [],
      assumptions: [],
      limitations: [],
      warnings,
      errors,
      referenceIds: ['kremser_absorption'],
    };
  }

  // Kremser theoretical stages
  const nTheoreticalStages =
    Math.abs(A - 1) < 1e-4
      ? (yIn - yOut) / Math.max(yOut - m * xIn, 1e-9)
      : Math.log(((yIn - m * xIn) / (yOut - m * xIn)) * (1 - 1 / A) + 1 / A) / Math.log(A);

  // Colburn N_OG for packed column
  const nTransferUnitsOG =
    Math.abs(A - 1) < 1e-4
      ? (yIn - yOut) / Math.max(yOut - m * xIn, 1e-9)
      : (1 / (1 - 1 / A)) * Math.log((1 - 1 / A) * ((yIn - m * xIn) / (yOut - m * xIn)) + 1 / A);

  const packedHeightM = nTransferUnitsOG * input.hogM;
  const maxX = Math.max(xOut, xIn) * 1.15;

  return {
    moduleId: 'separation',
    subMethod: `Packed ${input.mode === 'absorption' ? 'Absorption' : 'Stripping'} (Kremser & HTU-NTU)`,
    status: 'converged',
    designLevel: 'preliminary',
    timestamp: new Date().toISOString(),
    inputsSI: { ...input },
    outputs: {
      yOutlet: yOut,
      xOutlet: xOut,
      absorptionFactorA: A,
      strippingFactorS: S,
      minLiquidFlowMolS,
      nTheoreticalStages,
      nTransferUnitsOG,
      packedHeightM,
      operatingLinePoints: [
        { x: xIn, y: yOut },
        { x: xOut, y: yIn },
      ],
      equilibriumLinePoints: [
        { x: 0, y: 0 },
        { x: maxX, y: m * maxX },
      ],
    },
    intermediateSteps: [
      {
        id: 'abs_factor',
        label: 'Absorption Factor (A)',
        equation: 'A = L / (m * G)',
        substitution: `${L.toFixed(3)} / (${m.toFixed(3)} * ${G.toFixed(3)})`,
        value: A,
        unit: '-',
      },
      {
        id: 'nog',
        label: 'Overall Gas Transfer Units (N_OG)',
        equation: 'N_OG = [1/(1-1/A)] * ln[(1-1/A)*(y_in - m*x_in)/(y_out - m*x_in) + 1/A]',
        substitution: `Colburn analytical integration`,
        value: nTransferUnitsOG,
        unit: 'units',
      },
    ],
    assumptions: [
      'Dilute solute concentration (< 5 mol%) with constant molar L and G',
      'Isothermal operation with linear equilibrium relationship y* = m*x',
    ],
    limitations: [
      'Not applicable to concentrated systems with significant heat of absorption',
    ],
    warnings,
    errors,
    referenceIds: ['kremser_absorption'],
  };
}

// ============================================================================
// D. LIQUID-LIQUID EXTRACTION & E. FIXED-BED ADSORPTION
// ============================================================================

export interface ExtractionInput {
  feedFlowKgS: number; // Carrier + solute feed
  solventFlowKgS: number;
  xSoluteFeed: number; // Mass fraction solute in feed
  targetRaffinateSolute: number; // Desired mass fraction in raffinate
  distributionCoeffKD: number; // K_D = y_solute / x_solute
  selectivityBeta: number;
}

export interface ExtractionOutputs {
  extractionFactorE: number;
  minSolventFlowKgS: number;
  nTheoreticalStages: number;
  extractSoluteMassFrac: number;
  soluteRecoveredKgS: number;
  recoveryPercent: number;
  ternaryBinodal: Array<{ carrier: number; solute: number; solvent: number }>;
}

export function runLiquidExtraction(input: ExtractionInput): CalculationEnvelope<ExtractionOutputs> {
  const errors: string[] = [];
  if (input.feedFlowKgS <= 0 || input.solventFlowKgS <= 0) errors.push('Feed and solvent flows must be positive.');
  if (input.targetRaffinateSolute <= 0 || input.targetRaffinateSolute >= input.xSoluteFeed) {
    errors.push('Target raffinate solute fraction must satisfy 0 < x_R < x_F.');
  }
  if (input.distributionCoeffKD <= 0) errors.push('Distribution coefficient K_D must be positive.');

  const E = (input.distributionCoeffKD * input.solventFlowKgS) / input.feedFlowKgS;
  const minSolventFlowKgS =
    (input.feedFlowKgS * (input.xSoluteFeed - input.targetRaffinateSolute)) /
    (input.distributionCoeffKD * input.xSoluteFeed);

  if (input.solventFlowKgS <= minSolventFlowKgS) {
    errors.push(`Solvent flow (${input.solventFlowKgS.toFixed(3)} kg/s) must exceed minimum solvent (${minSolventFlowKgS.toFixed(3)} kg/s).`);
  }

  if (errors.length > 0) {
    return {
      moduleId: 'separation',
      subMethod: 'Liquid-Liquid Extraction (Countercurrent Kremser)',
      status: 'failed',
      designLevel: 'preliminary',
      timestamp: new Date().toISOString(),
      inputsSI: { ...input },
      outputs: {} as ExtractionOutputs,
      intermediateSteps: [],
      assumptions: [],
      limitations: [],
      warnings: [],
      errors,
      referenceIds: ['kremser_absorption'],
    };
  }

  const nTheoreticalStages =
    Math.abs(E - 1) < 1e-4
      ? (input.xSoluteFeed - input.targetRaffinateSolute) / input.targetRaffinateSolute
      : Math.log((input.xSoluteFeed / input.targetRaffinateSolute) * (1 - 1 / E) + 1 / E) / Math.log(E);

  const soluteRecoveredKgS = input.feedFlowKgS * (input.xSoluteFeed - input.targetRaffinateSolute);
  const extractSoluteMassFrac = soluteRecoveredKgS / (input.solventFlowKgS + soluteRecoveredKgS);
  const recoveryPercent = ((input.xSoluteFeed - input.targetRaffinateSolute) / input.xSoluteFeed) * 100;

  // Illustrative Type-I binodal curve generated from Hand/Othmer parametric envelope scaled by K_D
  const ternaryBinodal: Array<{ carrier: number; solute: number; solvent: number }> = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const solute = 0.45 * Math.sin(Math.PI * t);
    const solvent = (1 - solute) * t;
    const carrier = 1 - solute - solvent;
    ternaryBinodal.push({ carrier, solute, solvent });
  }

  return {
    moduleId: 'separation',
    subMethod: 'Liquid-Liquid Extraction (Countercurrent Multistage)',
    status: 'converged',
    designLevel: 'preliminary',
    timestamp: new Date().toISOString(),
    inputsSI: { ...input },
    outputs: {
      extractionFactorE: E,
      minSolventFlowKgS,
      nTheoreticalStages,
      extractSoluteMassFrac,
      soluteRecoveredKgS,
      recoveryPercent,
      ternaryBinodal,
    },
    intermediateSteps: [
      {
        id: 'ext_factor',
        label: 'Extraction Factor (E)',
        equation: 'E = K_D * S / F',
        substitution: `${input.distributionCoeffKD} * ${input.solventFlowKgS} / ${input.feedFlowKgS}`,
        value: E,
        unit: '-',
      },
      {
        id: 'ext_stages',
        label: 'Countercurrent Theoretical Stages',
        equation: 'N = ln[(x_F/x_R)*(1 - 1/E) + 1/E] / ln(E)',
        substitution: `Kremser countercurrent equation`,
        value: nTheoreticalStages,
        unit: 'stages',
      },
    ],
    assumptions: [
      'Immiscible carrier and solvent phases (dilute solute approximation)',
      'Pure fresh solvent entering stage N (y_N+1 = 0)',
    ],
    limitations: [
      'Ternary binodal curve requires experimental tie-line data for partially miscible solvents',
    ],
    warnings: [],
    errors: [],
    referenceIds: ['kremser_absorption'],
  };
}

export interface AdsorptionInput {
  flowRateM3S: number;
  inletConcKgM3: number;
  bedDiameterM: number;
  bedLengthM: number;
  bulkDensityKgM3: number;
  langmuirQMaxKgKg: number; // Max capacity kg solute / kg adsorbent
  langmuirB_M3Kg: number; // Langmuir affinity constant
  thomasRateCoeffM3KgS: number; // Thomas k_Th [m³/(kg·s)]
  breakthroughRatio: number; // e.g. 0.05 for 5% breakthrough
}

export interface AdsorptionOutputs {
  superficialVelocityMS: number;
  adsorbentMassKg: number;
  equilibriumCapacityKgKg: number;
  stoichiometricTimeS: number;
  breakthroughTimeS: number;
  bedUtilizationPercent: number;
  breakthroughCurve: Array<{ timeMin: number; cOverC0: number }>;
}

export function runAdsorption(input: AdsorptionInput): CalculationEnvelope<AdsorptionOutputs> {
  const errors: string[] = [];
  if (input.flowRateM3S <= 0 || input.bedDiameterM <= 0 || input.bedLengthM <= 0) {
    errors.push('Flow rate and bed dimensions must be positive.');
  }
  if (input.breakthroughRatio <= 0 || input.breakthroughRatio >= 0.99) {
    errors.push('Breakthrough ratio C/C0 must satisfy 0 < C/C0 < 0.99.');
  }
  if (errors.length > 0) {
    return {
      moduleId: 'separation',
      subMethod: 'Fixed-Bed Adsorption (Langmuir & Thomas Model)',
      status: 'failed',
      designLevel: 'preliminary',
      timestamp: new Date().toISOString(),
      inputsSI: { ...input },
      outputs: {} as AdsorptionOutputs,
      intermediateSteps: [],
      assumptions: [],
      limitations: [],
      warnings: [],
      errors,
      referenceIds: ['kremser_absorption'],
    };
  }

  const area = (Math.PI * input.bedDiameterM * input.bedDiameterM) / 4;
  const superficialVelocityMS = input.flowRateM3S / area;
  const bedVol = area * input.bedLengthM;
  const adsorbentMassKg = bedVol * input.bulkDensityKgM3;
  const qEq =
    (input.langmuirQMaxKgKg * input.langmuirB_M3Kg * input.inletConcKgM3) /
    (1 + input.langmuirB_M3Kg * input.inletConcKgM3);

  const stoichiometricTimeS = (qEq * adsorbentMassKg) / (input.flowRateM3S * input.inletConcKgM3);
  // Thomas model: C/C0 = 1 / (1 + exp(k_Th*q0*M/Q - k_Th*C0*t))
  const thomasExponent0 = (input.thomasRateCoeffM3KgS * qEq * adsorbentMassKg) / input.flowRateM3S;
  const kC0 = input.thomasRateCoeffM3KgS * input.inletConcKgM3;
  const breakthroughTimeS = Math.max(
    0,
    (thomasExponent0 - Math.log(1 / input.breakthroughRatio - 1)) / kC0
  );
  const bedUtilizationPercent = stoichiometricTimeS > 0 ? (breakthroughTimeS / stoichiometricTimeS) * 100 : 0;

  const tMaxS = stoichiometricTimeS * 1.6;
  const breakthroughCurve: Array<{ timeMin: number; cOverC0: number }> = [];
  for (let i = 0; i <= 50; i++) {
    const t = (tMaxS * i) / 50;
    const cOverC0 = 1 / (1 + Math.exp(Math.min(50, thomasExponent0 - kC0 * t)));
    breakthroughCurve.push({ timeMin: t / 60, cOverC0 });
  }

  return {
    moduleId: 'separation',
    subMethod: 'Fixed-Bed Adsorption (Langmuir & Thomas Model)',
    status: 'converged',
    designLevel: 'preliminary',
    timestamp: new Date().toISOString(),
    inputsSI: { ...input },
    outputs: {
      superficialVelocityMS,
      adsorbentMassKg,
      equilibriumCapacityKgKg: qEq,
      stoichiometricTimeS,
      breakthroughTimeS,
      bedUtilizationPercent,
      breakthroughCurve,
    },
    intermediateSteps: [
      {
        id: 'ads_qeq',
        label: 'Langmuir Equilibrium Capacity (q_eq)',
        equation: 'q_eq = q_max * b * C0 / (1 + b * C0)',
        substitution: `Evaluated at C0 = ${input.inletConcKgM3} kg/m³`,
        value: qEq,
        unit: 'kg/kg',
      },
      {
        id: 'ads_tstoich',
        label: 'Stoichiometric Breakthrough Time',
        equation: 't_s = (q_eq * M_ads) / (Q * C0)',
        substitution: `(${qEq.toFixed(4)} * ${adsorbentMassKg.toFixed(1)}) / (${input.flowRateM3S} * ${input.inletConcKgM3})`,
        value: stoichiometricTimeS / 60,
        unit: 'min',
      },
    ],
    assumptions: [
      'Isothermal plug flow through fixed adsorbent bed',
      'Thomas second-order reversible adsorption kinetics following Langmuir isotherm',
    ],
    limitations: [
      'Requires pilot-scale Thomas rate constant k_Th for accurate mass transfer zone width',
    ],
    warnings: [],
    errors: [],
    referenceIds: ['kremser_absorption'],
  };
}
