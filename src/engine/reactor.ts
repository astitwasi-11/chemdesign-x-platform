/**
 * MODULE 03: CHEMICAL REACTOR DESIGN ENGINE
 * Supports: Batch, CSTR, PFR, and Multiple CSTRs in Series.
 * Enforces user-supplied or explicitly documented kinetics (never invents kinetic constants).
 */

import { CalculationEnvelope, IntermediateStep } from './types';

export type ReactorType = 'cstr' | 'pfr' | 'batch' | 'multi_cstr';

export interface ReactorInput {
  reactorType: ReactorType;
  thermalMode: 'isothermal' | 'non_isothermal_jacketed';
  /** Kinetic parameters supplied explicitly */
  preExponentialK0: number; // In consistent units: (mol/m3)^(1 - orderA - orderB) / s
  activationEnergyJPerMol: number; // Ea [J/mol]
  reactionOrderA: number; // n
  reactionOrderB: number; // m (0 if unimolecular / excess B)
  kineticSourceLabel: string; // Traceability note for kinetic constants

  /** Feed & Stoichiometry */
  volumetricFlowM3S: number; // v0 (used for flow reactors; for batch, represents batch volume m3)
  ca0MolM3: number; // Initial / inlet concentration of limiting reactant A [mol/m³]
  cb0MolM3: number; // Initial / inlet concentration of B [mol/m³]
  stoichRatioBPerA: number; // b/a stoichiometric coefficient ratio
  targetConversion: number; // 0 < X < 1
  numCstrTanks?: number; // For multi_cstr (default 3)

  /** Energy balance */
  inletTempK: number;
  deltaHRxnJPerMol: number; // Negative = exothermic, Positive = endothermic
  fluidDensityKgM3: number;
  fluidCpJPerKgK: number;
  jacketTempK?: number; // Coolant/heating medium Ta
  uaPerVolumeWPerM3K?: number; // U*a heat transfer area per unit reactor volume [W/(m³·K)]
}

export interface ReactorOutputs {
  rateConstantAtInlet: number;
  reactorVolumeM3: number;
  residenceTimeS: number;
  outletConversion: number;
  outletConcentrationAMolM3: number;
  outletTempK: number;
  heatDutyW: number; // Positive = heat removed, Negative = heat added (at isothermal or jacket total)
  adiabaticTempRiseK: number;
  profile: Array<{
    coordinate: number; // Volume [m3] for PFR/CSTR or Time [s] for Batch
    coordinateLabel: string;
    conversion: number;
    tempC: number;
    rateMolM3S: number;
    caMolM3: number;
  }>;
}

export function runReactorDesign(input: ReactorInput): CalculationEnvelope<ReactorOutputs> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const R = 8.314462618;

  if (input.preExponentialK0 <= 0) errors.push('Arrhenius pre-exponential factor k0 must be positive.');
  if (input.activationEnergyJPerMol < 0) errors.push('Activation energy Ea cannot be negative.');
  if (input.ca0MolM3 <= 0) errors.push('Initial reactant concentration C_A0 must be positive.');
  if (input.volumetricFlowM3S <= 0) errors.push('Volumetric flowrate (or batch volume) must be positive.');
  if (input.targetConversion <= 0 || input.targetConversion >= 0.999) {
    errors.push('Target conversion X must satisfy 0 < X < 0.999.');
  }
  if (input.inletTempK <= 100) errors.push('Inlet temperature must exceed 100 K.');
  if (!input.kineticSourceLabel || input.kineticSourceLabel.trim().length < 3) {
    warnings.push('Kinetic source label is empty; document experimental or literature origin for traceability.');
  }

  if (input.reactionOrderB > 0 && input.cb0MolM3 < input.stoichRatioBPerA * input.ca0MolM3 * input.targetConversion) {
    errors.push(
      `Reactant B (C_B0 = ${input.cb0MolM3} mol/m³) is insufficient to reach target conversion X = ${input.targetConversion} of A.`
    );
  }

  if (errors.length > 0) {
    return {
      moduleId: 'reactor',
      subMethod: `Reactor Design (${input.reactorType.toUpperCase()})`,
      status: 'failed',
      designLevel: 'preliminary',
      timestamp: new Date().toISOString(),
      inputsSI: { ...input },
      outputs: {} as ReactorOutputs,
      intermediateSteps: [],
      assumptions: [],
      limitations: [],
      warnings,
      errors,
      referenceIds: ['fogler_reactors'],
    };
  }

  const rateConst = (T: number) => input.preExponentialK0 * Math.exp(-input.activationEnergyJPerMol / (R * T));
  const rateExpr = (X: number, T: number) => {
    const ca = Math.max(0, input.ca0MolM3 * (1 - X));
    const cb = Math.max(0, input.cb0MolM3 - input.stoichRatioBPerA * input.ca0MolM3 * X);
    return rateConst(T) * Math.pow(ca, input.reactionOrderA) * Math.pow(cb, input.reactionOrderB);
  };

  const kInlet = rateConst(input.inletTempK);
  const fa0 = input.volumetricFlowM3S * input.ca0MolM3;
  const adiabaticTempRiseK =
    (-input.deltaHRxnJPerMol * input.ca0MolM3) / (input.fluidDensityKgM3 * input.fluidCpJPerKgK);

  let reactorVolumeM3 = 0;
  let residenceTimeS = 0;
  let outletTempK = input.inletTempK;
  let heatDutyW = 0;
  const profile: ReactorOutputs['profile'] = [];

  if (input.reactorType === 'cstr') {
    const rExit = rateExpr(input.targetConversion, input.inletTempK);
    if (rExit <= 1e-18) {
      errors.push('Reaction rate at target conversion approaches zero; CSTR volume diverges.');
    } else {
      reactorVolumeM3 = (fa0 * input.targetConversion) / rExit;
      residenceTimeS = reactorVolumeM3 / input.volumetricFlowM3S;
      heatDutyW = -fa0 * input.targetConversion * input.deltaHRxnJPerMol; // Heat removal for exothermic (dH < 0 => Q > 0)
      profile.push(
        {
          coordinate: 0,
          coordinateLabel: 'Inlet',
          conversion: 0,
          tempC: input.inletTempK - 273.15,
          rateMolM3S: rateExpr(0, input.inletTempK),
          caMolM3: input.ca0MolM3,
        },
        {
          coordinate: reactorVolumeM3,
          coordinateLabel: 'CSTR Tank',
          conversion: input.targetConversion,
          tempC: outletTempK - 273.15,
          rateMolM3S: rExit,
          caMolM3: input.ca0MolM3 * (1 - input.targetConversion),
        }
      );
    }
  } else if (input.reactorType === 'multi_cstr') {
    const N = Math.max(2, Math.min(20, Math.round(input.numCstrTanks ?? 3)));
    // Find equal tank volume V_i via bisection so final conversion X_N = targetConversion
    const evalCascade = (vTank: number): { xOut: number; stages: Array<{ x: number; r: number }> } => {
      let xPrev = 0;
      const stages: Array<{ x: number; r: number }> = [];
      for (let i = 0; i < N; i++) {
        // Solve x_i - x_{i-1} - (vTank / fa0) * r(x_i) = 0 by bisection on [xPrev, 0.99999]
        let lo = xPrev;
        let hi = 0.999999;
        for (let iter = 0; iter < 50; iter++) {
          const mid = 0.5 * (lo + hi);
          const lhs = mid - xPrev - (vTank / fa0) * rateExpr(mid, input.inletTempK);
          if (lhs < 0) lo = mid;
          else hi = mid;
        }
        xPrev = 0.5 * (lo + hi);
        stages.push({ x: xPrev, r: rateExpr(xPrev, input.inletTempK) });
      }
      return { xOut: xPrev, stages };
    };

    const singleV = (fa0 * input.targetConversion) / rateExpr(input.targetConversion, input.inletTempK);
    let vLo = 1e-6;
    let vHi = singleV * 1.5;
    for (let iter = 0; iter < 55; iter++) {
      const vMid = 0.5 * (vLo + vHi);
      if (evalCascade(vMid).xOut < input.targetConversion) vLo = vMid;
      else vHi = vMid;
    }
    const vTank = 0.5 * (vLo + vHi);
    const finalRes = evalCascade(vTank);
    reactorVolumeM3 = vTank * N;
    residenceTimeS = reactorVolumeM3 / input.volumetricFlowM3S;
    heatDutyW = -fa0 * input.targetConversion * input.deltaHRxnJPerMol;

    profile.push({
      coordinate: 0,
      coordinateLabel: 'Feed',
      conversion: 0,
      tempC: input.inletTempK - 273.15,
      rateMolM3S: rateExpr(0, input.inletTempK),
      caMolM3: input.ca0MolM3,
    });
    finalRes.stages.forEach((st, idx) => {
      profile.push({
        coordinate: vTank * (idx + 1),
        coordinateLabel: `Tank ${idx + 1}`,
        conversion: st.x,
        tempC: input.inletTempK - 273.15,
        rateMolM3S: st.r,
        caMolM3: input.ca0MolM3 * (1 - st.x),
      });
    });
  } else if (input.reactorType === 'pfr') {
    // Integrate dV/dX = Fa0 / (-r_A(X, T)) or coupled RK4 for non-isothermal jacketed PFR
    if (input.thermalMode === 'isothermal') {
      const steps = 60;
      const dX = input.targetConversion / steps;
      let vol = 0;
      profile.push({
        coordinate: 0,
        coordinateLabel: '0.00 m³',
        conversion: 0,
        tempC: input.inletTempK - 273.15,
        rateMolM3S: rateExpr(0, input.inletTempK),
        caMolM3: input.ca0MolM3,
      });
      for (let i = 0; i < steps; i++) {
        const x0 = i * dX;
        const xMid = x0 + 0.5 * dX;
        const x1 = x0 + dX;
        const k1 = fa0 / rateExpr(x0, input.inletTempK);
        const k2 = fa0 / rateExpr(xMid, input.inletTempK);
        const k3 = k2;
        const k4 = fa0 / rateExpr(x1, input.inletTempK);
        vol += (dX / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
        if ((i + 1) % 3 === 0 || i === steps - 1) {
          profile.push({
            coordinate: vol,
            coordinateLabel: `${vol.toFixed(2)} m³`,
            conversion: x1,
            tempC: input.inletTempK - 273.15,
            rateMolM3S: rateExpr(x1, input.inletTempK),
            caMolM3: input.ca0MolM3 * (1 - x1),
          });
        }
      }
      reactorVolumeM3 = vol;
      residenceTimeS = reactorVolumeM3 / input.volumetricFlowM3S;
      heatDutyW = -fa0 * input.targetConversion * input.deltaHRxnJPerMol;
    } else {
      // Non-isothermal jacketed PFR: integrate dV/dX and dT/dX via RK4
      const ua = input.uaPerVolumeWPerM3K ?? 500;
      const ta = input.jacketTempK ?? input.inletTempK;
      const mCp = input.volumetricFlowM3S * input.fluidDensityKgM3 * input.fluidCpJPerKgK;
      const steps = 80;
      const dX = input.targetConversion / steps;
      let vol = 0;
      let T = input.inletTempK;
      let qCum = 0;

      profile.push({
        coordinate: 0,
        coordinateLabel: '0.00 m³',
        conversion: 0,
        tempC: T - 273.15,
        rateMolM3S: rateExpr(0, T),
        caMolM3: input.ca0MolM3,
      });

      for (let i = 0; i < steps; i++) {
        const x0 = i * dX;
        const derivs = (xVal: number, tVal: number) => {
          const r = Math.max(rateExpr(xVal, tVal), 1e-18);
          const dVdX = fa0 / r;
          const dTdX = ((ua * (ta - tVal) + r * (-input.deltaHRxnJPerMol)) * dVdX) / mCp;
          return { dVdX, dTdX };
        };
        const k1 = derivs(x0, T);
        const k2 = derivs(x0 + 0.5 * dX, T + 0.5 * dX * k1.dTdX);
        const k3 = derivs(x0 + 0.5 * dX, T + 0.5 * dX * k2.dTdX);
        const k4 = derivs(x0 + dX, T + dX * k3.dTdX);

        const dV = (dX / 6) * (k1.dVdX + 2 * k2.dVdX + 2 * k3.dVdX + k4.dVdX);
        const dT = (dX / 6) * (k1.dTdX + 2 * k2.dTdX + 2 * k3.dTdX + k4.dTdX);
        qCum += ua * (T + 0.5 * dT - ta) * dV;
        vol += dV;
        T += dT;

        if ((i + 1) % 4 === 0 || i === steps - 1) {
          profile.push({
            coordinate: vol,
            coordinateLabel: `${vol.toFixed(2)} m³`,
            conversion: x0 + dX,
            tempC: T - 273.15,
            rateMolM3S: rateExpr(x0 + dX, T),
            caMolM3: input.ca0MolM3 * (1 - (x0 + dX)),
          });
        }
      }
      reactorVolumeM3 = vol;
      residenceTimeS = reactorVolumeM3 / input.volumetricFlowM3S;
      outletTempK = T;
      heatDutyW = qCum;
      if (outletTempK > input.inletTempK + 80) {
        warnings.push(`Significant exothermic temperature rise detected (T_out = ${(outletTempK - 273.15).toFixed(1)} °C). Evaluate thermal runaway margin.`);
      }
    }
  } else {
    // Batch reactor: volumetricFlowM3S serves as batch charge volume V_batch; solve batch reaction time t
    reactorVolumeM3 = input.volumetricFlowM3S;
    const steps = 60;
    const dX = input.targetConversion / steps;
    let timeS = 0;
    profile.push({
      coordinate: 0,
      coordinateLabel: '0 s',
      conversion: 0,
      tempC: input.inletTempK - 273.15,
      rateMolM3S: rateExpr(0, input.inletTempK),
      caMolM3: input.ca0MolM3,
    });
    for (let i = 0; i < steps; i++) {
      const x0 = i * dX;
      const xMid = x0 + 0.5 * dX;
      const x1 = x0 + dX;
      const k1 = input.ca0MolM3 / rateExpr(x0, input.inletTempK);
      const k2 = input.ca0MolM3 / rateExpr(xMid, input.inletTempK);
      const k3 = k2;
      const k4 = input.ca0MolM3 / rateExpr(x1, input.inletTempK);
      timeS += (dX / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
      if ((i + 1) % 3 === 0 || i === steps - 1) {
        profile.push({
          coordinate: timeS,
          coordinateLabel: `${timeS.toFixed(1)} s`,
          conversion: x1,
          tempC: input.inletTempK - 273.15,
          rateMolM3S: rateExpr(x1, input.inletTempK),
          caMolM3: input.ca0MolM3 * (1 - x1),
        });
      }
    }
    residenceTimeS = timeS;
    heatDutyW =
      (-reactorVolumeM3 * input.ca0MolM3 * input.targetConversion * input.deltaHRxnJPerMol) /
      Math.max(timeS, 1e-6);
  }

  const intermediateSteps: IntermediateStep[] = [
    {
      id: 'rxn_k',
      label: 'Arrhenius Rate Constant at Inlet T',
      equation: 'k(T) = k0 * exp(-Ea / (R * T))',
      substitution: `${input.preExponentialK0.toExponential(3)} * exp(-${input.activationEnergyJPerMol} / (8.3145 * ${input.inletTempK}))`,
      value: kInlet,
      unit: 'SI kinetic units',
    },
    {
      id: 'rxn_tau',
      label: input.reactorType === 'batch' ? 'Batch Reaction Time' : 'Space Time (tau)',
      equation: input.reactorType === 'batch' ? 't = integral(C_A0 / -r_A dX)' : 'tau = V / v_0',
      substitution: input.reactorType === 'batch' ? 'RK4 numerical integration' : `${reactorVolumeM3.toFixed(3)} / ${input.volumetricFlowM3S}`,
      value: residenceTimeS,
      unit: 's',
    },
    {
      id: 'rxn_adiabatic',
      label: 'Adiabatic Temperature Change',
      equation: 'Delta_T_ad = (-Delta_H_rxn * C_A0) / (rho * Cp)',
      substitution: `(${-input.deltaHRxnJPerMol} * ${input.ca0MolM3}) / (${input.fluidDensityKgM3} * ${input.fluidCpJPerKgK})`,
      value: adiabaticTempRiseK,
      unit: 'K',
    },
  ];

  return {
    moduleId: 'reactor',
    subMethod: `${input.reactorType.toUpperCase()} (${input.thermalMode.replaceAll('_', ' ')})`,
    status: errors.length > 0 ? 'failed' : warnings.length > 0 ? 'warning' : 'converged',
    designLevel: 'preliminary',
    timestamp: new Date().toISOString(),
    inputsSI: { ...input },
    outputs: {
      rateConstantAtInlet: kInlet,
      reactorVolumeM3,
      residenceTimeS,
      outletConversion: input.targetConversion,
      outletConcentrationAMolM3: input.ca0MolM3 * (1 - input.targetConversion),
      outletTempK,
      heatDutyW,
      adiabaticTempRiseK,
      profile,
    },
    intermediateSteps,
    assumptions: [
      `Kinetic constants sourced from: ${input.kineticSourceLabel}`,
      'Constant fluid density (liquid phase or equimolar gas phase, epsilon = 0)',
      'Ideal macromixing (CSTR) or ideal plug flow (PFR)',
    ],
    limitations: [
      'Catalyst effectiveness factors, mass transfer resistance, and axial dispersion are excluded',
    ],
    warnings,
    errors,
    referenceIds: ['fogler_reactors'],
  };
}
