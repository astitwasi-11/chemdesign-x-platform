/**
 * CHEMDESIGN X — Automated Engineering Validation & Software Unit Test Suite
 * Tests dimensional consistency, thermodynamic correlations, textbook benchmarks,
 * numerical convergence, boundary conditions, and invalid input handling.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { convertUnit, toSI } from '../src/engine/units';
import {
  COMPONENT_DB,
  bubblePointTemperatureK,
  checkThermoApplicability,
  pengRobinsonPure,
  vaporPressurePa,
} from '../src/engine/thermo';
import {
  runAbsorption,
  runAdsorption,
  runBinaryDistillation,
  runLiquidExtraction,
  runMulticomponentFUG,
} from '../src/engine/separation';
import { runHeatExchangerDesign } from '../src/engine/heatTransfer';
import { runReactorDesign } from '../src/engine/reactor';
import { runFluidFlowDesign, solveDarcyFrictionFactor } from '../src/engine/fluidFlow';
import { runFlowsheetSimulation } from '../src/engine/simulation';
import {
  evaluateComponentSafetyEnvelope,
  evaluateRiskMatrix,
  runGaussianDispersion,
  runReliefSizing,
} from '../src/engine/safety';

test('Unit Conversion Engine: Accuracy & Dimensional Incompatibility Rejection', () => {
  assert.ok(Math.abs(convertUnit(100, 'C', 'K') - 373.15) < 1e-6);
  assert.ok(Math.abs(convertUnit(212, 'F', 'C') - 100.0) < 1e-6);
  assert.ok(Math.abs(convertUnit(18, 'dF', 'dC') - 10.0) < 1e-6);
  assert.ok(Math.abs(convertUnit(1, 'atm', 'kPa') - 101.325) < 1e-6);
  assert.ok(Math.abs(convertUnit(1, 'bar', 'psi') - 14.50377) < 1e-4);

  // Reject dimensionally incompatible conversion
  assert.throws(() => convertUnit(10, 'C', 'dC'), /Dimensionally incompatible/);
  assert.throws(() => convertUnit(10, 'm', 'kg'), /Dimensionally incompatible/);
  // Reject below absolute zero
  assert.throws(() => toSI(-300, 'C', 'temperature_abs'), /below 0 K/);
});

test('Thermodynamics: Antoine Vapor Pressure & Bubble Point Benchmark', () => {
  const water = COMPONENT_DB.water;
  const vp100 = vaporPressurePa(water, 373.15);
  assert.ok(Math.abs(vp100.psatPa - 101325) / 101325 < 0.002);

  const benzene = COMPONENT_DB.benzene;
  const toluene = COMPONENT_DB.toluene;
  const bp = bubblePointTemperatureK([benzene, toluene], [0.5, 0.5], 101325);
  const bpC = bp.tempK - 273.15;
  // Equimolar Benzene-Toluene at 1 atm boils near 92.1 °C
  assert.ok(bpC > 90 && bpC < 94, `Expected ~92.1 C, got ${bpC}`);

  // NRTL applicability gating
  assert.equal(checkThermoApplicability('nrtl', ['benzene', 'toluene'], 101325).valid, false);
  assert.equal(checkThermoApplicability('nrtl', ['ethanol', 'water'], 101325).valid, true);

  // Peng-Robinson compressibility sanity check for propane vapor
  const pr = pengRobinsonPure(COMPONENT_DB.propane, 350, 1e5);
  assert.ok(pr.zVapor > 0.95 && pr.zVapor < 1.0);
});

test('Module 01A: Binary Distillation (Benzene-Toluene Textbook Benchmark)', () => {
  // McCabe, Smith & Harriott 7th Ed. Ch. 21 style Benzene-Toluene column
  const res = runBinaryDistillation({
    lightComponentId: 'benzene',
    heavyComponentId: 'toluene',
    thermoModel: 'raoults_ideal',
    columnType: 'tray',
    feedFlowMolS: 10,
    zFeed: 0.44,
    xDistillate: 0.974,
    xBottoms: 0.0235,
    qFeed: 1.0,
    refluxRatioMultiplier: 1.5,
    useDirectRefluxRatio: true,
    directRefluxRatio: 3.5,
    pressurePa: 101325,
    stageEfficiency: 0.75,
  });

  assert.equal(res.status, 'converged');
  // Overall mass balance closure: D + B == F
  assert.ok(Math.abs(res.outputs.distillateFlowMolS + res.outputs.bottomsFlowMolS - 10) < 1e-6);
  // Benzene-Toluene alpha ~ 2.4 - 2.5
  assert.ok(res.outputs.averageAlpha > 2.3 && res.outputs.averageAlpha < 2.65);
  // R_min ~ 1.3 - 1.5
  assert.ok(res.outputs.rMin > 1.2 && res.outputs.rMin < 1.65);
  // Theoretical stages ~ 11 - 14
  assert.ok(
    res.outputs.nTheoreticalMcCabeThiele >= 10 && res.outputs.nTheoreticalMcCabeThiele <= 16,
    `Expected 10-16 theoretical stages, got ${res.outputs.nTheoreticalMcCabeThiele}`
  );
  assert.ok(res.outputs.columnDiameterM > 0.3 && res.outputs.columnDiameterM < 2.5);

  // Invalid reflux below R_min must fail cleanly
  const badRes = runBinaryDistillation({
    lightComponentId: 'benzene',
    heavyComponentId: 'toluene',
    thermoModel: 'raoults_ideal',
    columnType: 'tray',
    feedFlowMolS: 10,
    zFeed: 0.44,
    xDistillate: 0.974,
    xBottoms: 0.0235,
    qFeed: 1.0,
    refluxRatioMultiplier: 0.8,
    useDirectRefluxRatio: true,
    directRefluxRatio: 0.8,
    pressurePa: 101325,
    stageEfficiency: 1.0,
  });
  assert.equal(badRes.status, 'failed');
  assert.ok(badRes.errors.length > 0);
});

test('Module 01B/C/D/E: Multicomponent FUG, Absorption, Extraction, Adsorption', () => {
  const fug = runMulticomponentFUG({
    components: [
      { name: 'Propane', feedFlowMolS: 5, alpha: 2.5, isLightKey: false, isHeavyKey: false },
      { name: 'i-Butane (LK)', feedFlowMolS: 15, alpha: 1.45, isLightKey: true, isHeavyKey: false },
      { name: 'n-Butane (HK)', feedFlowMolS: 25, alpha: 1.0, isLightKey: false, isHeavyKey: true },
      { name: 'n-Pentane', feedFlowMolS: 5, alpha: 0.42, isLightKey: false, isHeavyKey: false },
    ],
    lkRecoveryInDistillate: 0.98,
    hkRecoveryInBottoms: 0.98,
    qFeed: 1.0,
    refluxMultiplier: 1.3,
    stageEfficiency: 0.8,
  });
  assert.equal(fug.status, 'converged');
  assert.ok(fug.outputs.nMinFenske > 15 && fug.outputs.nMinFenske < 25);
  assert.ok(fug.outputs.underwoodTheta > 1.0 && fug.outputs.underwoodTheta < 1.45);

  const abs = runAbsorption({
    mode: 'absorption',
    gasFlowMolS: 10,
    liquidFlowMolS: 14,
    yInlet: 0.02,
    xInlet: 0,
    equilibriumSlopeM: 1.0,
    targetRecoveryFraction: 0.9,
    hogM: 0.8,
    columnDiameterM: 0.6,
  });
  assert.equal(abs.status, 'converged');
  // Analytical Kremser check: ln(10*(1-1/1.4) + 1/1.4) / ln(1.4) = 3.783 stages
  assert.ok(
    Math.abs(abs.outputs.nTheoreticalStages - 3.783) < 0.02,
    `Expected ~3.783 stages, got ${abs.outputs.nTheoreticalStages}`
  );

  const ext = runLiquidExtraction({
    feedFlowKgS: 2.0,
    solventFlowKgS: 3.0,
    xSoluteFeed: 0.12,
    targetRaffinateSolute: 0.01,
    distributionCoeffKD: 1.5,
    selectivityBeta: 12,
  });
  assert.equal(ext.status, 'converged');
  assert.ok(ext.outputs.nTheoreticalStages > 2 && ext.outputs.recoveryPercent > 90);

  const ads = runAdsorption({
    flowRateM3S: 0.01,
    inletConcKgM3: 0.5,
    bedDiameterM: 0.4,
    bedLengthM: 1.5,
    bulkDensityKgM3: 480,
    langmuirQMaxKgKg: 0.25,
    langmuirB_M3Kg: 4.0,
    thomasRateCoeffM3KgS: 0.002,
    breakthroughRatio: 0.05,
  });
  assert.equal(ads.status, 'converged');
  assert.ok(ads.outputs.breakthroughTimeS > 0 && ads.outputs.breakthroughTimeS < ads.outputs.stoichiometricTimeS);
});

test('Module 02: Heat Exchanger LMTD, Kern & Second-Law Validation', () => {
  const hx = runHeatExchangerDesign({
    exchangerType: 'shell_and_tube',
    temaDesignation: 'AES',
    arrangement: '1_2_shell_tube',
    hotMassFlowKgS: 8.0,
    hotCpJPerKgK: 2100,
    hotTinK: 393.15,
    hotToutK: 343.15,
    hotDensityKgM3: 820,
    hotViscosityPaS: 0.0007,
    hotThermalCondWPerMK: 0.13,
    hotFoulingM2KW: 0.0002,
    coldMassFlowKgS: 10.0,
    coldCpJPerKgK: 4184,
    coldTinK: 298.15,
    coldToutK: 318.2,
    solveColdTout: true,
    coldDensityKgM3: 995,
    coldViscosityPaS: 0.0008,
    coldThermalCondWPerMK: 0.61,
    coldFoulingM2KW: 0.00015,
    tubeOuterDiameterM: 0.01905,
    tubeWallThicknessM: 0.00211,
    tubeLengthM: 4.88,
    tubeCount: 140,
    tubePasses: 2,
    shellDiameterM: 0.45,
    baffleSpacingM: 0.25,
    tubePitchM: 0.0254,
    tubeWallThermalCondWPerMK: 45,
    hotSideLocation: 'shell',
  });
  assert.ok(hx.status === 'converged' || hx.status === 'warning');
  assert.ok(Math.abs(hx.outputs.heatDutyW - 840000) < 1);
  assert.ok(hx.outputs.ftCorrectionFactor > 0.85 && hx.outputs.ftCorrectionFactor <= 1.0);
  assert.ok(hx.outputs.uDirtyWPerM2K > 100 && hx.outputs.uDirtyWPerM2K < 1500);

  // Temperature cross violation must fail
  const badHx = runHeatExchangerDesign({
    exchangerType: 'shell_and_tube',
    arrangement: 'countercurrent',
    hotMassFlowKgS: 5,
    hotCpJPerKgK: 2000,
    hotTinK: 350,
    hotToutK: 310,
    hotDensityKgM3: 850,
    hotViscosityPaS: 0.001,
    hotThermalCondWPerMK: 0.14,
    hotFoulingM2KW: 0.0002,
    coldMassFlowKgS: 5,
    coldCpJPerKgK: 4184,
    coldTinK: 320, // Higher than hotToutK (310 K) => Second law violation
    coldToutK: 335,
    coldDensityKgM3: 995,
    coldViscosityPaS: 0.0009,
    coldThermalCondWPerMK: 0.6,
    coldFoulingM2KW: 0.0001,
    tubeOuterDiameterM: 0.01905,
    tubeWallThicknessM: 0.002,
    tubeLengthM: 4,
    tubeCount: 80,
    tubePasses: 1,
    shellDiameterM: 0.35,
    baffleSpacingM: 0.2,
    tubePitchM: 0.0254,
    tubeWallThermalCondWPerMK: 45,
    hotSideLocation: 'shell',
  });
  assert.equal(badHx.status, 'failed');
});

test('Module 03: Reactor Design Analytical vs RK4 Numerical Verification', () => {
  // First-order isothermal PFR analytical check: V = (v0 / k) * ln(1 / (1 - X))
  const v0 = 0.05;
  const k0 = 0.02; // Ea = 0 -> k = 0.02 s^-1
  const X = 0.85;
  const expectedVpfr = (v0 / k0) * Math.log(1 / (1 - X));
  const pfr = runReactorDesign({
    reactorType: 'pfr',
    thermalMode: 'isothermal',
    preExponentialK0: k0,
    activationEnergyJPerMol: 0,
    reactionOrderA: 1,
    reactionOrderB: 0,
    kineticSourceLabel: 'Analytical 1st-order verification benchmark',
    volumetricFlowM3S: v0,
    ca0MolM3: 1000,
    cb0MolM3: 0,
    stoichRatioBPerA: 0,
    targetConversion: X,
    inletTempK: 350,
    deltaHRxnJPerMol: -40000,
    fluidDensityKgM3: 900,
    fluidCpJPerKgK: 2000,
  });
  assert.equal(pfr.status, 'converged');
  assert.ok(
    Math.abs(pfr.outputs.reactorVolumeM3 - expectedVpfr) / expectedVpfr < 1e-4,
    `Expected ${expectedVpfr}, got ${pfr.outputs.reactorVolumeM3}`
  );

  // CSTR analytical check: V_CSTR = (v0 * X) / (k * (1 - X))
  const expectedVcstr = (v0 * X) / (k0 * (1 - X));
  const cstr = runReactorDesign({
    reactorType: 'cstr',
    thermalMode: 'isothermal',
    preExponentialK0: k0,
    activationEnergyJPerMol: 0,
    reactionOrderA: 1,
    reactionOrderB: 0,
    kineticSourceLabel: 'Analytical CSTR verification benchmark',
    volumetricFlowM3S: v0,
    ca0MolM3: 1000,
    cb0MolM3: 0,
    stoichRatioBPerA: 0,
    targetConversion: X,
    inletTempK: 350,
    deltaHRxnJPerMol: -40000,
    fluidDensityKgM3: 900,
    fluidCpJPerKgK: 2000,
  });
  assert.ok(Math.abs(cstr.outputs.reactorVolumeM3 - expectedVcstr) < 1e-6);
});

test('Module 04: Fluid Flow Colebrook-White, Darcy-Weisbach & NPSHa', () => {
  // Check Colebrook-White against smooth-pipe turbulent Blasius/Moody value at Re=100,000
  const f = solveDarcyFrictionFactor(100000, 0.00045);
  assert.ok(f > 0.019 && f < 0.021, `Expected f ~ 0.020, got ${f}`);

  const ff = runFluidFlowDesign({
    volumetricFlowM3S: 0.02,
    pipeDiameterM: 0.1,
    pipeLengthM: 120,
    pipeRoughnessM: 0.000045,
    fluidDensityKgM3: 997,
    fluidViscosityPaS: 0.00089,
    vaporPressurePa: 3170,
    suctionPressurePa: 101325,
    dischargePressurePa: 250000,
    staticLiftM: 10,
    suctionStaticHeadM: 2.0,
    suctionFrictionLossM: 0.4,
    fittings: [{ name: '90 deg elbow', kFactor: 0.75, quantity: 4 }],
    pumpEfficiency: 0.75,
    motorEfficiency: 0.92,
    pumpShutoffHeadM: 48,
    pumpRatedFlowM3S: 0.02,
    pumpRatedHeadM: 36,
    pumpNPSHrM: 3.5,
  });
  assert.equal(ff.status, 'converged');
  assert.equal(ff.outputs.flowRegime, 'Turbulent');
  assert.ok(ff.outputs.npshAvailableM > 10);
  assert.ok(ff.outputs.operatingPointFlowM3S !== null);
});

test('Module 05: Process Simulation Mass Balance & Topology Validation', () => {
  const sim = runFlowsheetSimulation({
    thermoModel: 'raoults_ideal',
    componentIds: ['benzene', 'toluene'],
    nodes: [
      { id: 'f1', tag: 'FEED-1', name: 'Feed', type: 'feed', x: 50, y: 120, params: { tempK: 365, pressurePa: 101325, molarFlowMolS: 10, z_benzene: 0.5, z_toluene: 0.5 } },
      { id: 'h1', tag: 'E-101', name: 'Preheater', type: 'heater', x: 220, y: 120, params: { outletTempK: 368, pressureDropPa: 0 } },
      { id: 'v1', tag: 'V-101', name: 'Flash Drum', type: 'flash', x: 390, y: 120, params: { tempK: 368, pressurePa: 101325 } },
      { id: 'p1', tag: 'PROD-V', name: 'Overhead Vapor', type: 'product', x: 580, y: 60, params: {} },
      { id: 'p2', tag: 'PROD-L', name: 'Bottoms Liquid', type: 'product', x: 580, y: 190, params: {} },
    ],
    edges: [
      { id: 's1', name: 'S-01', sourceNodeId: 'f1', sourcePort: 'out', targetNodeId: 'h1', targetPort: 'in' },
      { id: 's2', name: 'S-02', sourceNodeId: 'h1', sourcePort: 'out', targetNodeId: 'v1', targetPort: 'in' },
      { id: 's3', name: 'S-03', sourceNodeId: 'v1', sourcePort: 'vapor', targetNodeId: 'p1', targetPort: 'in' },
      { id: 's4', name: 'S-04', sourceNodeId: 'v1', sourcePort: 'liquid', targetNodeId: 'p2', targetPort: 'in' },
    ],
  });
  assert.equal(sim.outputs.converged, true);
  assert.ok(sim.outputs.massBalanceErrorPct < 0.001);
});

test('Module 06: Industrial Process Safety (HAZOP Matrix, Relief, Dispersion, Envelope)', () => {
  assert.equal(evaluateRiskMatrix(4, 4).level, 'Critical');
  assert.equal(evaluateRiskMatrix(1, 2).level, 'Low');

  const rel = runReliefSizing({
    phase: 'gas_vapor',
    massFlowKgS: 2.5,
    setPressurePa: 1000000,
    backPressurePa: 101325,
    relievingTempK: 380,
    molarMassGPerMol: 44.1,
    compressibilityZ: 0.95,
    heatCapacityRatioK: 1.15,
  });
  assert.ok(rel.outputs.orificeAreaMm2 > 100 && rel.outputs.recommendedApiOrificeLetter.length === 1);

  const disp = runGaussianDispersion({
    releaseRateKgS: 0.5,
    windSpeedMS: 3.0,
    releaseHeightM: 10,
    stabilityClass: 'D',
    molarMassGPerMol: 78.11,
    ambientTempK: 298.15,
    thresholdPpm: 500,
  });
  assert.ok(disp.outputs.maxCenterlineConcPpm > 0);

  const env = evaluateComponentSafetyEnvelope('benzene', 85, 2.0, 5.0, 150);
  assert.ok(env.some((c) => c.check === 'Flammability / Flash Point' && c.status === 'Warning'));
});
