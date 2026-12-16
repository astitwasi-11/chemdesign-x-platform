/**
 * MODULE 02: HEAT TRANSFER EQUIPMENT DESIGN ENGINE
 * Supports TEMA Shell-and-Tube, Double-Pipe, Plate Heat Exchangers, Condensers, and Reboilers.
 * Methods: LMTD + Bowman-Mueller-Nagle Ft factor, Dittus-Boelter / Sieder-Tate tube-side,
 * Kern shell-side correlation, fouling resistances, and pressure drop estimation.
 */

import { CalculationEnvelope, IntermediateStep } from './types';

export type ExchangerType =
  | 'shell_and_tube'
  | 'double_pipe'
  | 'plate'
  | 'condenser'
  | 'reboiler';

export type FlowArrangement = 'countercurrent' | 'cocurrent' | '1_2_shell_tube' | '2_4_shell_tube';

export interface HeatExchangerInput {
  exchangerType: ExchangerType;
  temaDesignation?: string; // e.g. 'AES', 'BEM', 'AKT'
  arrangement: FlowArrangement;

  // Hot stream (SI)
  hotMassFlowKgS: number;
  hotCpJPerKgK: number;
  hotTinK: number;
  hotToutK: number;
  hotDensityKgM3: number;
  hotViscosityPaS: number;
  hotThermalCondWPerMK: number;
  hotFoulingM2KW: number;
  hotLatentHeatJPerKg?: number; // For isothermal condensation
  hotIsPhaseChange?: boolean;

  // Cold stream (SI)
  coldMassFlowKgS: number;
  coldCpJPerKgK: number;
  coldTinK: number;
  coldToutK: number; // Optional/computed if solveColdTout = true
  solveColdTout?: boolean;
  coldDensityKgM3: number;
  coldViscosityPaS: number;
  coldThermalCondWPerMK: number;
  coldFoulingM2KW: number;
  coldLatentHeatJPerKg?: number;
  coldIsPhaseChange?: boolean;

  // Exchanger Geometry (SI)
  tubeOuterDiameterM: number; // e.g. 0.01905 (3/4")
  tubeWallThicknessM: number; // e.g. 0.00211
  tubeLengthM: number; // e.g. 4.88
  tubeCount: number; // e.g. 120
  tubePasses: number; // 1, 2, 4
  shellDiameterM: number; // e.g. 0.45
  baffleSpacingM: number; // e.g. 0.25
  tubePitchM: number; // e.g. 0.0254
  tubeWallThermalCondWPerMK: number; // Carbon steel ~ 45, 316SS ~ 16
  hotSideLocation: 'shell' | 'tube';
}

export interface HeatExchangerOutputs {
  heatDutyW: number;
  resolvedColdToutK: number;
  lmtdK: number;
  ftCorrectionFactor: number;
  effectiveDeltaTMTD_K: number;
  reynoldsTube: number;
  prandtlTube: number;
  nusseltTube: number;
  hTubeWPerM2K: number;
  reynoldsShell: number;
  prandtlShell: number;
  nusseltShell: number;
  hShellWPerM2K: number;
  uCleanWPerM2K: number;
  uDirtyWPerM2K: number;
  requiredAreaM2: number;
  installedAreaM2: number;
  overdesignPercent: number;
  tubeVelocityMS: number;
  tubePressureDropPa: number;
  shellVelocityMS: number;
  shellPressureDropPa: number;
  temperatureProfile: Array<{
    normalizedLength: number;
    hotTempC: number;
    coldTempC: number;
  }>;
}

export function runHeatExchangerDesign(
  input: HeatExchangerInput
): CalculationEnvelope<HeatExchangerOutputs> {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (input.hotMassFlowKgS <= 0 || input.coldMassFlowKgS <= 0) {
    errors.push('Hot and cold stream mass flowrates must be positive.');
  }
  if (input.hotTinK <= input.hotToutK && !input.hotIsPhaseChange) {
    errors.push('Hot stream inlet temperature must exceed hot stream outlet temperature.');
  }
  if (input.tubeOuterDiameterM <= 2 * input.tubeWallThicknessM) {
    errors.push('Tube outer diameter must exceed twice the wall thickness.');
  }
  if (input.tubePitchM <= input.tubeOuterDiameterM) {
    errors.push('Tube pitch must exceed tube outer diameter.');
  }

  // Heat Duty from Hot side
  const heatDutyW = input.hotIsPhaseChange
    ? input.hotMassFlowKgS * (input.hotLatentHeatJPerKg ?? 2256400)
    : input.hotMassFlowKgS * input.hotCpJPerKgK * (input.hotTinK - input.hotToutK);

  let resolvedColdToutK = input.coldToutK;
  if (input.solveColdTout) {
    resolvedColdToutK = input.coldIsPhaseChange
      ? input.coldTinK
      : input.coldTinK + heatDutyW / (input.coldMassFlowKgS * input.coldCpJPerKgK);
  } else if (!input.coldIsPhaseChange) {
    const coldDutyW = input.coldMassFlowKgS * input.coldCpJPerKgK * (resolvedColdToutK - input.coldTinK);
    const relDiff = Math.abs(heatDutyW - coldDutyW) / Math.max(heatDutyW, 1);
    if (relDiff > 0.02) {
      warnings.push(
        `Energy balance mismatch of ${(relDiff * 100).toFixed(1)}% between hot-side duty (${(heatDutyW / 1000).toFixed(1)} kW) and cold-side duty (${(coldDutyW / 1000).toFixed(1)} kW). Enable "Solve Cold Outlet Temp" for strict closure.`
      );
    }
  }

  if (!input.coldIsPhaseChange && resolvedColdToutK <= input.coldTinK) {
    errors.push('Cold stream outlet temperature must exceed cold stream inlet temperature.');
  }

  // Temperature cross / second-law check
  const isCocurrent = input.arrangement === 'cocurrent';
  const dT1 = isCocurrent ? input.hotTinK - input.coldTinK : input.hotTinK - resolvedColdToutK;
  const dT2 = isCocurrent ? input.hotToutK - resolvedColdToutK : input.hotToutK - input.coldTinK;

  if (dT1 <= 0 || dT2 <= 0) {
    errors.push(
      `Temperature cross detected (ΔT1 = ${dT1.toFixed(2)} K, ΔT2 = ${dT2.toFixed(2)} K). Second Law of Thermodynamics violated.`
    );
  }

  if (errors.length > 0) {
    return {
      moduleId: 'heat_transfer',
      subMethod: `Heat Exchanger Design (${input.exchangerType})`,
      status: 'failed',
      designLevel: 'preliminary',
      timestamp: new Date().toISOString(),
      inputsSI: { ...input },
      outputs: {} as HeatExchangerOutputs,
      intermediateSteps: [],
      assumptions: [],
      limitations: [],
      warnings,
      errors,
      referenceIds: ['kern_heat_exchanger'],
    };
  }

  const lmtdK =
    Math.abs(dT1 - dT2) < 1e-4 ? dT1 : (dT1 - dT2) / Math.log(dT1 / dT2);

  // Bowman-Mueller-Nagle Ft correction factor for 1-2 or 2-4 shell-and-tube
  let ftCorrectionFactor = 1.0;
  if (input.arrangement === '1_2_shell_tube' || input.arrangement === '2_4_shell_tube') {
    const R = (input.hotTinK - input.hotToutK) / Math.max(resolvedColdToutK - input.coldTinK, 1e-6);
    const P = (resolvedColdToutK - input.coldTinK) / Math.max(input.hotTinK - input.coldTinK, 1e-6);

    if (R > 1e-4 && P > 1e-4 && P < 1) {
      const Nshells = input.arrangement === '2_4_shell_tube' ? 2 : 1;
      const calcF12 = (pVal: number, rVal: number): number => {
        if (Math.abs(rVal - 1) < 1e-3) {
          const num = pVal * Math.SQRT2;
          const den = (1 - pVal) * Math.log((2 - pVal * (2 - Math.SQRT2)) / (2 - pVal * (2 + Math.SQRT2)));
          return num / den;
        }
        const S = Math.sqrt(rVal * rVal + 1);
        const num = (S / (rVal - 1)) * Math.log((1 - pVal) / (1 - rVal * pVal));
        const argA = 2 - pVal * (rVal + 1 - S);
        const argB = 2 - pVal * (rVal + 1 + S);
        if (argA <= 0 || argB <= 0 || (1 - rVal * pVal) <= 0) return NaN;
        const den = Math.log(argA / argB);
        return num / den;
      };

      let pSingle = P;
      if (Nshells === 2) {
        const term = Math.sqrt(Math.max((1 - P * R) / Math.max(1 - P, 1e-9), 0));
        pSingle = (1 - term) / (R - term);
      }
      const fCalc = calcF12(pSingle, R);
      if (!Number.isFinite(fCalc) || fCalc <= 0) {
        errors.push('Temperature cross in multi-pass shell: F_t factor undefined. Add shells in series or use pure countercurrent.');
      } else {
        ftCorrectionFactor = Math.min(1.0, fCalc);
        if (ftCorrectionFactor < 0.75) {
          warnings.push(`LMTD correction factor F_t = ${ftCorrectionFactor.toFixed(3)} is below 0.75 recommended minimum; consider 2 shells in series.`);
        }
      }
    }
  }

  if (errors.length > 0) {
    return {
      moduleId: 'heat_transfer',
      subMethod: `Heat Exchanger Design (${input.exchangerType})`,
      status: 'failed',
      designLevel: 'preliminary',
      timestamp: new Date().toISOString(),
      inputsSI: { ...input },
      outputs: {} as HeatExchangerOutputs,
      intermediateSteps: [],
      assumptions: [],
      limitations: [],
      warnings,
      errors,
      referenceIds: ['kern_heat_exchanger'],
    };
  }

  const effectiveDeltaTMTD_K = lmtdK * ftCorrectionFactor;

  // Assign tube-side and shell-side properties
  const tubeHot = input.hotSideLocation === 'tube';
  const mTube = tubeHot ? input.hotMassFlowKgS : input.coldMassFlowKgS;
  const rhoTube = tubeHot ? input.hotDensityKgM3 : input.coldDensityKgM3;
  const muTube = tubeHot ? input.hotViscosityPaS : input.coldViscosityPaS;
  const cpTube = tubeHot ? input.hotCpJPerKgK : input.coldCpJPerKgK;
  const kTube = tubeHot ? input.hotThermalCondWPerMK : input.coldThermalCondWPerMK;
  const rfTube = tubeHot ? input.hotFoulingM2KW : input.coldFoulingM2KW;

  const mShell = tubeHot ? input.coldMassFlowKgS : input.hotMassFlowKgS;
  const rhoShell = tubeHot ? input.coldDensityKgM3 : input.hotDensityKgM3;
  const muShell = tubeHot ? input.coldViscosityPaS : input.hotViscosityPaS;
  const cpShell = tubeHot ? input.coldCpJPerKgK : input.hotCpJPerKgK;
  const kShell = tubeHot ? input.coldThermalCondWPerMK : input.hotThermalCondWPerMK;
  const rfShell = tubeHot ? input.coldFoulingM2KW : input.hotFoulingM2KW;

  // Tube-side hydraulics & Dittus-Boelter / Laminar correlation
  const di = input.tubeOuterDiameterM - 2 * input.tubeWallThicknessM;
  const dOut = input.tubeOuterDiameterM;
  const tubesPerPass = input.tubeCount / Math.max(1, input.tubePasses);
  const flowAreaTube = tubesPerPass * ((Math.PI * di * di) / 4);
  const tubeVelocityMS = mTube / (rhoTube * flowAreaTube);
  const reynoldsTube = (rhoTube * tubeVelocityMS * di) / muTube;
  const prandtlTube = (cpTube * muTube) / kTube;

  let nusseltTube: number;
  if (reynoldsTube < 2300) {
    // Sieder-Tate laminar entry correlation
    const gz = reynoldsTube * prandtlTube * (di / input.tubeLengthM);
    nusseltTube = Math.max(3.66, 1.86 * Math.pow(gz, 1 / 3));
    warnings.push(`Tube-side flow is laminar (Re = ${reynoldsTube.toFixed(0)}); consider increasing tube passes to raise velocity.`);
  } else {
    const expN = tubeHot ? 0.3 : 0.4; // Cooling n=0.3, heating n=0.4
    nusseltTube = 0.023 * Math.pow(reynoldsTube, 0.8) * Math.pow(prandtlTube, expN);
  }
  const hTubeWPerM2K = (nusseltTube * kTube) / di;

  // Shell-side Kern method (triangular pitch equivalent diameter)
  const deShell =
    (4 * (0.433 * input.tubePitchM * input.tubePitchM - (Math.PI * dOut * dOut) / 8)) /
    ((Math.PI * dOut) / 2);
  const clearance = input.tubePitchM - dOut;
  const shellCrossArea = (input.shellDiameterM * clearance * input.baffleSpacingM) / input.tubePitchM;
  const shellVelocityMS = mShell / (rhoShell * Math.max(shellCrossArea, 1e-6));
  const reynoldsShell = (rhoShell * shellVelocityMS * deShell) / muShell;
  const prandtlShell = (cpShell * muShell) / kShell;
  const nusseltShell = 0.36 * Math.pow(reynoldsShell, 0.55) * Math.pow(prandtlShell, 1 / 3);
  let hShellWPerM2K = (nusseltShell * kShell) / deShell;

  // If condenser or reboiler, account for typical phase-change film enhancement note
  if (input.exchangerType === 'condenser' && input.hotIsPhaseChange && !tubeHot) {
    hShellWPerM2K = Math.max(hShellWPerM2K, 1800);
  }

  // Overall U (based on tube outer area)
  const rWall = (dOut * Math.log(dOut / di)) / (2 * input.tubeWallThermalCondWPerMK);
  const invUClean = 1 / hShellWPerM2K + rWall + (dOut / di) * (1 / hTubeWPerM2K);
  const invUDirty = invUClean + rfShell + (dOut / di) * rfTube;
  const uCleanWPerM2K = 1 / invUClean;
  const uDirtyWPerM2K = 1 / invUDirty;

  const requiredAreaM2 = heatDutyW / (uDirtyWPerM2K * effectiveDeltaTMTD_K);
  const installedAreaM2 = input.tubeCount * Math.PI * dOut * input.tubeLengthM;
  const overdesignPercent = ((installedAreaM2 - requiredAreaM2) / requiredAreaM2) * 100;

  if (overdesignPercent < 0) {
    warnings.push(
      `Installed area (${installedAreaM2.toFixed(1)} m²) is smaller than required area (${requiredAreaM2.toFixed(1)} m²). Increase tube count or tube length.`
    );
  }

  // Pressure drops (Kern)
  const fTube = reynoldsTube < 2300 ? 64 / Math.max(reynoldsTube, 1) : 0.316 * Math.pow(reynoldsTube, -0.25);
  const tubePressureDropPa =
    input.tubePasses *
    ((fTube * (input.tubeLengthM / di) + 2.5) * 0.5 * rhoTube * tubeVelocityMS * tubeVelocityMS);

  const nBaffles = Math.max(1, Math.floor(input.tubeLengthM / input.baffleSpacingM) - 1);
  const fShell = Math.exp(0.576 - 0.19 * Math.log(Math.max(reynoldsShell, 10)));
  const shellPressureDropPa =
    fShell * (input.shellDiameterM / deShell) * (nBaffles + 1) * 0.5 * rhoShell * shellVelocityMS * shellVelocityMS;

  // Temperature profile along normalized exchanger length (0 -> 1)
  const temperatureProfile: Array<{ normalizedLength: number; hotTempC: number; coldTempC: number }> = [];
  for (let i = 0; i <= 20; i++) {
    const z = i / 20;
    const hotT = input.hotIsPhaseChange
      ? input.hotTinK
      : input.hotTinK - z * (input.hotTinK - input.hotToutK);
    const coldT = input.coldIsPhaseChange
      ? input.coldTinK
      : isCocurrent
      ? input.coldTinK + z * (resolvedColdToutK - input.coldTinK)
      : resolvedColdToutK - z * (resolvedColdToutK - input.coldTinK);
    temperatureProfile.push({
      normalizedLength: z,
      hotTempC: hotT - 273.15,
      coldTempC: coldT - 273.15,
    });
  }

  const intermediateSteps: IntermediateStep[] = [
    {
      id: 'hx_duty',
      label: 'Heat Transfer Duty (Q)',
      equation: 'Q = m_hot * Cp_hot * (T_h,in - T_h,out)',
      substitution: `${input.hotMassFlowKgS.toFixed(2)} * ${input.hotCpJPerKgK} * (${(input.hotTinK - input.hotToutK).toFixed(2)})`,
      value: heatDutyW / 1000,
      unit: 'kW',
    },
    {
      id: 'hx_lmtd',
      label: 'Log Mean Temperature Difference (LMTD)',
      equation: 'LMTD = (dT1 - dT2) / ln(dT1 / dT2)',
      substitution: `(${dT1.toFixed(2)} - ${dT2.toFixed(2)}) / ln(${dT1.toFixed(2)} / ${dT2.toFixed(2)})`,
      value: lmtdK,
      unit: 'K',
    },
    {
      id: 'hx_hi',
      label: 'Tube-Side Convective Coefficient (h_i)',
      equation: 'Nu_i = 0.023 * Re^0.8 * Pr^n;  h_i = Nu_i * k / d_i',
      substitution: `Re = ${reynoldsTube.toFixed(0)}, Pr = ${prandtlTube.toFixed(2)}`,
      value: hTubeWPerM2K,
      unit: 'W/(m²·K)',
    },
    {
      id: 'hx_ho',
      label: 'Shell-Side Convective Coefficient (h_o, Kern)',
      equation: 'Nu_o = 0.36 * Re_s^0.55 * Pr_s^(1/3)',
      substitution: `Re_s = ${reynoldsShell.toFixed(0)}, D_e = ${(deShell * 1000).toFixed(1)} mm`,
      value: hShellWPerM2K,
      unit: 'W/(m²·K)',
    },
    {
      id: 'hx_u',
      label: 'Overall Dirty Heat Transfer Coefficient (U_o)',
      equation: '1/U_o = 1/h_o + R_fo + R_wall + (d_o/d_i)*(R_fi + 1/h_i)',
      substitution: `Clean U_c = ${uCleanWPerM2K.toFixed(1)} W/(m²·K)`,
      value: uDirtyWPerM2K,
      unit: 'W/(m²·K)',
    },
  ];

  return {
    moduleId: 'heat_transfer',
    subMethod: `Heat Exchanger Design (${input.exchangerType.replaceAll('_', ' ')})`,
    status: warnings.length > 0 ? 'warning' : 'converged',
    designLevel: 'preliminary',
    timestamp: new Date().toISOString(),
    inputsSI: { ...input },
    outputs: {
      heatDutyW,
      resolvedColdToutK,
      lmtdK,
      ftCorrectionFactor,
      effectiveDeltaTMTD_K,
      reynoldsTube,
      prandtlTube,
      nusseltTube,
      hTubeWPerM2K,
      reynoldsShell,
      prandtlShell,
      nusseltShell,
      hShellWPerM2K,
      uCleanWPerM2K,
      uDirtyWPerM2K,
      requiredAreaM2,
      installedAreaM2,
      overdesignPercent,
      tubeVelocityMS,
      tubePressureDropPa,
      shellVelocityMS,
      shellPressureDropPa,
      temperatureProfile,
    },
    intermediateSteps,
    assumptions: [
      'Steady-state one-dimensional thermal resistance network',
      'Fluid thermophysical properties evaluated at arithmetic mean bulk temperatures',
      'Kern method assuming 25% baffle cut and standard tube-to-baffle clearances',
    ],
    limitations: [
      'Thermal sizing only; mechanical tubesheet thickness, nozzle loads, and flow-induced vibration require ASME/TEMA mechanical verification',
      'Shell-side bypass and leakage streams are lumped in Kern correlation; Bell-Delaware method is recommended for final rating',
    ],
    warnings,
    errors,
    referenceIds: ['kern_heat_exchanger'],
  };
}
