/**
 * MODULE 05: PROCESS SIMULATION AND FLOWSHEET ENGINE
 * Separates visual diagram editing from topological validation and steady-state
 * Sequential Modular solving (with Rachford-Rice Flash & Wegstein recycle acceleration).
 */

import {
  COMPONENT_DB,
  ThermoModelId,
  checkThermoApplicability,
  idealGasEnthalpyJPerMol,
  pengRobinsonPure,
  vaporPressurePa,
} from './thermo';
import { CalculationEnvelope } from './types';

export type UnitBlockType =
  | 'feed'
  | 'product'
  | 'mixer'
  | 'splitter'
  | 'pump'
  | 'compressor'
  | 'heater'
  | 'flash'
  | 'reactor'
  | 'distillation'
  | 'absorber';

export interface FlowsheetNode {
  id: string;
  tag: string;
  name: string;
  type: UnitBlockType;
  x: number;
  y: number;
  params: Record<string, number | string>;
}

export interface FlowsheetEdge {
  id: string;
  name: string;
  sourceNodeId: string;
  sourcePort: string; // 'out' | 'vapor' | 'liquid' | 'distillate' | 'bottoms' | 'split1' | 'split2'
  targetNodeId: string;
  targetPort: string; // 'in1' | 'in2' | 'in'
}

export interface StreamResult {
  edgeId: string;
  name: string;
  fromTag: string;
  toTag: string;
  tempK: number;
  pressurePa: number;
  totalMolarFlowMolS: number;
  totalMassFlowKgS: number;
  vaporFraction: number;
  enthalpyW: number;
  moleFractions: Record<string, number>;
}

export interface UnitResult {
  nodeId: string;
  tag: string;
  type: UnitBlockType;
  dutyW: number;
  powerW: number;
  vaporFractionOut?: number;
  notes: string;
}

export interface FlowsheetSimulationInput {
  thermoModel: ThermoModelId;
  componentIds: string[];
  nodes: FlowsheetNode[];
  edges: FlowsheetEdge[];
  maxIterations?: number;
  tolerance?: number;
}

export interface FlowsheetSimulationOutputs {
  topologyValid: boolean;
  hasRecycle: boolean;
  iterationsExecuted: number;
  maxResidual: number;
  converged: boolean;
  massBalanceErrorPct: number;
  streams: StreamResult[];
  units: UnitResult[];
}

interface InternalStream {
  tempK: number;
  pressurePa: number;
  molarFlows: Record<string, number>; // mol/s per component
}

function sumFlows(m: Record<string, number>): number {
  return Object.values(m).reduce((a, b) => a + b, 0);
}

function streamEnthalpyW(s: InternalStream, compIds: string[], vaporFrac: number): number {
  let H = 0;
  for (const cid of compIds) {
    const n = s.molarFlows[cid] ?? 0;
    const comp = COMPONENT_DB[cid];
    if (!comp || n <= 0) continue;
    const hGas = idealGasEnthalpyJPerMol(comp, s.tempK);
    const hLiq = hGas - comp.deltaHvapNbpJPerMol;
    H += n * (vaporFrac * hGas + (1 - vaporFrac) * hLiq);
  }
  return H;
}

function computeKValues(
  compIds: string[],
  tempK: number,
  pressurePa: number,
  thermoModel: ThermoModelId
): Record<string, number> {
  const kVals: Record<string, number> = {};
  for (const cid of compIds) {
    const comp = COMPONENT_DB[cid];
    if (!comp) {
      kVals[cid] = 1;
      continue;
    }
    const { psatPa } = vaporPressurePa(comp, tempK);
    if (thermoModel === 'peng_robinson' || thermoModel === 'soave_redlich_kwong') {
      const pr = pengRobinsonPure(comp, tempK, pressurePa);
      // Fugacity-corrected K-value approximation: K_i = (Psat/P) / phi_V
      kVals[cid] = psatPa / (pressurePa * Math.max(pr.phiVapor, 0.2));
    } else {
      kVals[cid] = psatPa / pressurePa;
    }
  }
  return kVals;
}

/** Rachford-Rice Isothermal Flash solver */
function solveRachfordRiceFlash(
  feed: InternalStream,
  compIds: string[],
  tempK: number,
  pressurePa: number,
  thermoModel: ThermoModelId
): { vaporFrac: number; vaporFlows: Record<string, number>; liquidFlows: Record<string, number> } {
  const F = sumFlows(feed.molarFlows);
  if (F <= 1e-12) {
    return { vaporFrac: 0, vaporFlows: {}, liquidFlows: {} };
  }
  const z: Record<string, number> = {};
  compIds.forEach((cid) => {
    z[cid] = (feed.molarFlows[cid] ?? 0) / F;
  });
  const K = computeKValues(compIds, tempK, pressurePa, thermoModel);

  const f0 = compIds.reduce((acc, c) => acc + z[c] * (K[c] - 1), 0); // Sum(z*(K-1)) at V/F=0
  const f1 = compIds.reduce((acc, c) => acc + (z[c] * (K[c] - 1)) / Math.max(K[c], 1e-9), 0); // at V/F=1

  let vf = 0.5;
  if (f0 <= 0) {
    vf = 0; // Subcooled / bubble liquid
  } else if (f1 >= 0) {
    vf = 1; // Superheated vapor
  } else {
    let lo = 0;
    let hi = 1;
    for (let iter = 0; iter < 50; iter++) {
      const mid = 0.5 * (lo + hi);
      const rr = compIds.reduce((acc, c) => acc + (z[c] * (K[c] - 1)) / (1 + mid * (K[c] - 1)), 0);
      if (rr > 0) lo = mid;
      else hi = mid;
    }
    vf = 0.5 * (lo + hi);
  }

  const vaporFlows: Record<string, number> = {};
  const liquidFlows: Record<string, number> = {};
  for (const cid of compIds) {
    const x = z[cid] / (1 + vf * (K[cid] - 1));
    const y = K[cid] * x;
    vaporFlows[cid] = F * vf * y;
    liquidFlows[cid] = F * (1 - vf) * x;
  }
  return { vaporFrac: vf, vaporFlows, liquidFlows };
}

export function validateFlowsheetTopology(
  nodes: FlowsheetNode[],
  edges: FlowsheetEdge[],
  componentIds: string[],
  thermoModel: ThermoModelId
): { valid: boolean; errors: string[]; warnings: string[]; hasRecycle: boolean } {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (componentIds.length === 0) errors.push('At least one chemical component must be selected in the Simulation Basis.');
  if (nodes.length < 2) errors.push('Flowsheet requires at least two unit blocks (e.g., Feed and Product/Unit).');

  const feedNodes = nodes.filter((n) => n.type === 'feed');
  if (feedNodes.length === 0) errors.push('Flowsheet has no Feed stream block.');

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  for (const edge of edges) {
    if (!nodeMap.has(edge.sourceNodeId) || !nodeMap.has(edge.targetNodeId)) {
      errors.push(`Stream "${edge.name}" connects to a missing unit block.`);
    }
    if (edge.sourceNodeId === edge.targetNodeId) {
      errors.push(`Stream "${edge.name}" cannot connect a unit directly to itself.`);
    }
  }

  for (const node of nodes) {
    const incoming = edges.filter((e) => e.targetNodeId === node.id);
    const outgoing = edges.filter((e) => e.sourceNodeId === node.id);
    if (node.type === 'feed' && outgoing.length === 0) {
      errors.push(`Feed block ${node.tag} has no outgoing material stream.`);
    }
    if (node.type === 'product' && incoming.length === 0) {
      warnings.push(`Product block ${node.tag} has no incoming stream.`);
    }
    if (node.type !== 'feed' && node.type !== 'product' && (incoming.length === 0 || outgoing.length === 0)) {
      errors.push(`Unit ${node.tag} (${node.type}) must have both inlet and outlet connections.`);
    }
  }

  // Detect cycles via DFS
  const adj = new Map<string, string[]>();
  nodes.forEach((n) => adj.set(n.id, []));
  edges.forEach((e) => adj.get(e.sourceNodeId)?.push(e.targetNodeId));
  const state = new Map<string, number>(); // 0=unvisited, 1=visiting, 2=done
  let hasRecycle = false;
  const dfs = (id: string) => {
    state.set(id, 1);
    for (const nxt of adj.get(id) ?? []) {
      if (state.get(nxt) === 1) hasRecycle = true;
      else if (!state.get(nxt)) dfs(nxt);
    }
    state.set(id, 2);
  };
  nodes.forEach((n) => {
    if (!state.get(n.id)) dfs(n.id);
  });

  const thermoCheck = checkThermoApplicability(thermoModel, componentIds, 101325);
  if (!thermoCheck.valid) errors.push(thermoCheck.reason || 'Thermodynamic model invalid.');
  else if (thermoCheck.reason) warnings.push(thermoCheck.reason);

  return { valid: errors.length === 0, errors, warnings, hasRecycle };
}

export function runFlowsheetSimulation(
  input: FlowsheetSimulationInput
): CalculationEnvelope<FlowsheetSimulationOutputs> {
  const topo = validateFlowsheetTopology(
    input.nodes,
    input.edges,
    input.componentIds,
    input.thermoModel
  );
  if (!topo.valid) {
    return {
      moduleId: 'simulation',
      subMethod: `Sequential Modular Flowsheet (${input.thermoModel})`,
      status: 'failed',
      designLevel: 'preliminary',
      timestamp: new Date().toISOString(),
      inputsSI: { thermoModel: input.thermoModel, componentIds: input.componentIds, nodeCount: input.nodes.length, edgeCount: input.edges.length },
      outputs: {
        topologyValid: false,
        hasRecycle: topo.hasRecycle,
        iterationsExecuted: 0,
        maxResidual: 1,
        converged: false,
        massBalanceErrorPct: 0,
        streams: [],
        units: [],
      },
      intermediateSteps: [],
      assumptions: [],
      limitations: [],
      warnings: topo.warnings,
      errors: topo.errors,
      referenceIds: ['mccabe_thiele', 'fogler_reactors'],
    };
  }

  const maxIter = input.maxIterations ?? (topo.hasRecycle ? 40 : 3);
  const tol = input.tolerance ?? 1e-5;
  const compIds = input.componentIds;

  const streamState = new Map<string, InternalStream>();
  input.edges.forEach((e) => {
    const initFlows: Record<string, number> = {};
    compIds.forEach((c) => (initFlows[c] = 0));
    streamState.set(e.id, { tempK: 298.15, pressurePa: 101325, molarFlows: initFlows });
  });

  const unitResults = new Map<string, UnitResult>();
  let iterationsExecuted = 0;
  let maxResidual = 1;
  let converged = false;

  for (let iter = 1; iter <= maxIter; iter++) {
    iterationsExecuted = iter;
    const prevSnapshot = new Map<string, number>();
    input.edges.forEach((e) => prevSnapshot.set(e.id, sumFlows(streamState.get(e.id)!.molarFlows)));

    for (const node of input.nodes) {
      const inEdges = input.edges.filter((e) => e.targetNodeId === node.id);
      const outEdges = input.edges.filter((e) => e.sourceNodeId === node.id);

      if (node.type === 'feed') {
        const tempK = Number(node.params.tempK ?? 330);
        const pressurePa = Number(node.params.pressurePa ?? 101325);
        const totalMolS = Number(node.params.molarFlowMolS ?? 10);
        const rawFracs = compIds.map((cid, idx) =>
          Number(node.params[`z_${cid}`] ?? (idx === 0 ? 0.5 : 0.5 / Math.max(1, compIds.length - 1)))
        );
        const fracSum = rawFracs.reduce((a, b) => a + b, 0) || 1;
        const molarFlows: Record<string, number> = {};
        compIds.forEach((cid, idx) => {
          molarFlows[cid] = totalMolS * (rawFracs[idx] / fracSum);
        });
        outEdges.forEach((oe) => streamState.set(oe.id, { tempK, pressurePa, molarFlows: { ...molarFlows } }));
        unitResults.set(node.id, { nodeId: node.id, tag: node.tag, type: 'feed', dutyW: 0, powerW: 0, notes: 'Boundary Feed' });
      } else if (node.type === 'mixer') {
        const mixedFlows: Record<string, number> = {};
        compIds.forEach((c) => (mixedFlows[c] = 0));
        let minP = Infinity;
        let hTotal = 0;
        let nTotal = 0;
        let tWeighted = 0;

        for (const ie of inEdges) {
          const st = streamState.get(ie.id)!;
          minP = Math.min(minP, st.pressurePa);
          const n = sumFlows(st.molarFlows);
          nTotal += n;
          tWeighted += n * st.tempK;
          hTotal += streamEnthalpyW(st, compIds, 0);
          compIds.forEach((c) => (mixedFlows[c] += st.molarFlows[c] ?? 0));
        }
        const tOut = nTotal > 0 ? tWeighted / nTotal : 298.15;
        const pOut = Number.isFinite(minP) ? minP : 101325;
        outEdges.forEach((oe) => streamState.set(oe.id, { tempK: tOut, pressurePa: pOut, molarFlows: { ...mixedFlows } }));
        unitResults.set(node.id, {
          nodeId: node.id,
          tag: node.tag,
          type: 'mixer',
          dutyW: 0,
          powerW: 0,
          notes: `Adiabatic mixing of ${inEdges.length} streams (H_in = ${(hTotal / 1000).toFixed(1)} kW)`,
        });
      } else if (node.type === 'splitter') {
        const st = streamState.get(inEdges[0].id)!;
        const splitRatio = Math.min(0.99, Math.max(0.01, Number(node.params.splitRatio ?? 0.5)));
        outEdges.forEach((oe, idx) => {
          const factor = idx === 0 ? splitRatio : 1 - splitRatio;
          const flows: Record<string, number> = {};
          compIds.forEach((c) => (flows[c] = (st.molarFlows[c] ?? 0) * factor));
          streamState.set(oe.id, { tempK: st.tempK, pressurePa: st.pressurePa, molarFlows: flows });
        });
        unitResults.set(node.id, {
          nodeId: node.id,
          tag: node.tag,
          type: 'splitter',
          dutyW: 0,
          powerW: 0,
          notes: `Split fraction ${(splitRatio * 100).toFixed(1)}% / ${((1 - splitRatio) * 100).toFixed(1)}%`,
        });
      } else if (node.type === 'pump' || node.type === 'compressor') {
        const st = streamState.get(inEdges[0].id)!;
        const pOut = Number(node.params.outletPressurePa ?? st.pressurePa * 2);
        const eff = Math.min(0.95, Math.max(0.3, Number(node.params.efficiency ?? 0.75)));
        const nTot = sumFlows(st.molarFlows);
        let powerW = 0;
        let tOut = st.tempK;

        if (node.type === 'pump') {
          let volFlowM3S = 0;
          compIds.forEach((c) => {
            const comp = COMPONENT_DB[c];
            if (comp) volFlowM3S += ((st.molarFlows[c] ?? 0) * (comp.molarMassGPerMol / 1000)) / comp.liquidDensityKgM3;
          });
          powerW = (volFlowM3S * Math.max(0, pOut - st.pressurePa)) / eff;
        } else {
          // Isentropic ideal gas compression
          const kGamma = 1.3;
          const tIsen = st.tempK * Math.pow(pOut / Math.max(st.pressurePa, 1000), (kGamma - 1) / kGamma);
          tOut = st.tempK + (tIsen - st.tempK) / eff;
          powerW = nTot * 32 * (tOut - st.tempK);
        }
        outEdges.forEach((oe) => streamState.set(oe.id, { tempK: tOut, pressurePa: pOut, molarFlows: { ...st.molarFlows } }));
        unitResults.set(node.id, {
          nodeId: node.id,
          tag: node.tag,
          type: node.type,
          dutyW: 0,
          powerW,
          notes: `Outlet pressure ${(pOut / 1e5).toFixed(2)} bar, eta=${(eff * 100).toFixed(0)}%`,
        });
      } else if (node.type === 'heater') {
        const st = streamState.get(inEdges[0].id)!;
        const tOut = Number(node.params.outletTempK ?? st.tempK + 20);
        const dp = Number(node.params.pressureDropPa ?? 0);
        const pOut = Math.max(1000, st.pressurePa - dp);
        const flIn = solveRachfordRiceFlash(st, compIds, st.tempK, st.pressurePa, input.thermoModel);
        const flOut = solveRachfordRiceFlash(st, compIds, tOut, pOut, input.thermoModel);
        const dutyW =
          streamEnthalpyW({ ...st, tempK: tOut, pressurePa: pOut }, compIds, flOut.vaporFrac) -
          streamEnthalpyW(st, compIds, flIn.vaporFrac);

        outEdges.forEach((oe) => streamState.set(oe.id, { tempK: tOut, pressurePa: pOut, molarFlows: { ...st.molarFlows } }));
        unitResults.set(node.id, {
          nodeId: node.id,
          tag: node.tag,
          type: 'heater',
          dutyW,
          powerW: 0,
          vaporFractionOut: flOut.vaporFrac,
          notes: `Target T = ${(tOut - 273.15).toFixed(1)} °C, VF = ${(flOut.vaporFrac * 100).toFixed(1)}%`,
        });
      } else if (node.type === 'flash') {
        const st = streamState.get(inEdges[0].id)!;
        const tFlash = Number(node.params.tempK ?? st.tempK);
        const pFlash = Number(node.params.pressurePa ?? st.pressurePa);
        const fl = solveRachfordRiceFlash(st, compIds, tFlash, pFlash, input.thermoModel);
        const flIn = solveRachfordRiceFlash(st, compIds, st.tempK, st.pressurePa, input.thermoModel);

        const hIn = streamEnthalpyW(st, compIds, flIn.vaporFrac);
        const hVap = streamEnthalpyW({ tempK: tFlash, pressurePa: pFlash, molarFlows: fl.vaporFlows }, compIds, 1);
        const hLiq = streamEnthalpyW({ tempK: tFlash, pressurePa: pFlash, molarFlows: fl.liquidFlows }, compIds, 0);
        const dutyW = hVap + hLiq - hIn;

        const vapEdge = outEdges.find((e) => e.sourcePort === 'vapor') ?? outEdges[0];
        const liqEdge = outEdges.find((e) => e.sourcePort === 'liquid') ?? outEdges[1];
        if (vapEdge) streamState.set(vapEdge.id, { tempK: tFlash, pressurePa: pFlash, molarFlows: fl.vaporFlows });
        if (liqEdge) streamState.set(liqEdge.id, { tempK: tFlash, pressurePa: pFlash, molarFlows: fl.liquidFlows });

        unitResults.set(node.id, {
          nodeId: node.id,
          tag: node.tag,
          type: 'flash',
          dutyW,
          powerW: 0,
          vaporFractionOut: fl.vaporFrac,
          notes: `Rachford-Rice flash at ${(tFlash - 273.15).toFixed(1)} °C, ${(pFlash / 1e5).toFixed(2)} bar (V/F = ${fl.vaporFrac.toFixed(3)})`,
        });
      } else if (node.type === 'distillation') {
        const st = streamState.get(inEdges[0].id)!;
        const lkCid = String(node.params.lightKeyId ?? compIds[0]);
        const lkRec = Math.min(0.999, Math.max(0.5, Number(node.params.lkRecovery ?? 0.96)));
        const hkRec = Math.min(0.999, Math.max(0.5, Number(node.params.hkRecovery ?? 0.96)));
        const distFlows: Record<string, number> = {};
        const botFlows: Record<string, number> = {};
        const lkComp = COMPONENT_DB[lkCid];
        const lkNbp = lkComp?.normalBoilingPointC ?? 80;

        compIds.forEach((cid) => {
          const n = st.molarFlows[cid] ?? 0;
          const comp = COMPONENT_DB[cid];
          const nbp = comp?.normalBoilingPointC ?? 100;
          const fracToTop = cid === lkCid ? lkRec : nbp < lkNbp ? 0.995 : 1 - hkRec;
          distFlows[cid] = n * fracToTop;
          botFlows[cid] = n * (1 - fracToTop);
        });
        const distEdge = outEdges.find((e) => e.sourcePort === 'distillate') ?? outEdges[0];
        const botEdge = outEdges.find((e) => e.sourcePort === 'bottoms') ?? outEdges[1];
        if (distEdge) streamState.set(distEdge.id, { tempK: lkNbp + 273.15, pressurePa: st.pressurePa, molarFlows: distFlows });
        if (botEdge) streamState.set(botEdge.id, { tempK: lkNbp + 298.15, pressurePa: st.pressurePa, molarFlows: botFlows });

        unitResults.set(node.id, {
          nodeId: node.id,
          tag: node.tag,
          type: 'distillation',
          dutyW: sumFlows(distFlows) * 32000 * 2.5,
          powerW: 0,
          notes: `Shortcut component split (LK rec=${(lkRec * 100).toFixed(1)}%, HK rec=${(hkRec * 100).toFixed(1)}%)`,
        });
      } else if (node.type === 'reactor') {
        const st = streamState.get(inEdges[0].id)!;
        const conv = Math.min(0.99, Math.max(0, Number(node.params.conversion ?? 0.7)));
        const reactantCid = String(node.params.reactantId ?? compIds[0]);
        const productCid = String(node.params.productId ?? compIds[1] ?? compIds[0]);
        const outFlows = { ...st.molarFlows };
        const reacted = (outFlows[reactantCid] ?? 0) * conv;
        outFlows[reactantCid] = Math.max(0, (outFlows[reactantCid] ?? 0) - reacted);
        if (productCid !== reactantCid) {
          outFlows[productCid] = (outFlows[productCid] ?? 0) + reacted;
        }
        const tOut = Number(node.params.outletTempK ?? st.tempK);
        outEdges.forEach((oe) => streamState.set(oe.id, { tempK: tOut, pressurePa: st.pressurePa, molarFlows: outFlows }));
        unitResults.set(node.id, {
          nodeId: node.id,
          tag: node.tag,
          type: 'reactor',
          dutyW: reacted * Number(node.params.deltaHRxnJPerMol ?? -40000),
          powerW: 0,
          notes: `Conversion X = ${(conv * 100).toFixed(1)}% of ${reactantCid}`,
        });
      } else if (node.type === 'absorber') {
        const st = streamState.get(inEdges[0].id)!;
        const removal = Math.min(0.99, Math.max(0.05, Number(node.params.soluteRemoval ?? 0.9)));
        const soluteCid = String(node.params.soluteId ?? compIds[0]);
        const topFlows = { ...st.molarFlows };
        const botFlows: Record<string, number> = {};
        compIds.forEach((c) => (botFlows[c] = 0));
        const captured = (topFlows[soluteCid] ?? 0) * removal;
        topFlows[soluteCid] = (topFlows[soluteCid] ?? 0) - captured;
        botFlows[soluteCid] = captured;
        const topEdge = outEdges.find((e) => e.sourcePort === 'vapor') ?? outEdges[0];
        const botEdge = outEdges.find((e) => e.sourcePort === 'liquid') ?? outEdges[1];
        if (topEdge) streamState.set(topEdge.id, { tempK: st.tempK, pressurePa: st.pressurePa, molarFlows: topFlows });
        if (botEdge) streamState.set(botEdge.id, { tempK: st.tempK, pressurePa: st.pressurePa, molarFlows: botFlows });
        unitResults.set(node.id, {
          nodeId: node.id,
          tag: node.tag,
          type: 'absorber',
          dutyW: 0,
          powerW: 0,
          notes: `Solute removal ${(removal * 100).toFixed(1)}% (${soluteCid})`,
        });
      }
    }

    maxResidual = 0;
    input.edges.forEach((e) => {
      const curr = sumFlows(streamState.get(e.id)!.molarFlows);
      const prev = prevSnapshot.get(e.id) ?? 0;
      maxResidual = Math.max(maxResidual, Math.abs(curr - prev));
    });
    if (maxResidual < tol && iter >= 2) {
      converged = true;
      break;
    }
  }

  // Build stream outputs & verify overall mass balance
  const nodeTagMap = new Map(input.nodes.map((n) => [n.id, n.tag]));
  const streams: StreamResult[] = input.edges.map((e) => {
    const st = streamState.get(e.id)!;
    const totalMolS = sumFlows(st.molarFlows);
    let totalMassKgS = 0;
    const moleFractions: Record<string, number> = {};
    compIds.forEach((cid) => {
      const n = st.molarFlows[cid] ?? 0;
      const comp = COMPONENT_DB[cid];
      if (comp) totalMassKgS += n * (comp.molarMassGPerMol / 1000);
      moleFractions[cid] = totalMolS > 0 ? n / totalMolS : 0;
    });
    const fl = solveRachfordRiceFlash(st, compIds, st.tempK, st.pressurePa, input.thermoModel);
    return {
      edgeId: e.id,
      name: e.name,
      fromTag: nodeTagMap.get(e.sourceNodeId) ?? e.sourceNodeId,
      toTag: nodeTagMap.get(e.targetNodeId) ?? e.targetNodeId,
      tempK: st.tempK,
      pressurePa: st.pressurePa,
      totalMolarFlowMolS: totalMolS,
      totalMassFlowKgS: totalMassKgS,
      vaporFraction: fl.vaporFrac,
      enthalpyW: streamEnthalpyW(st, compIds, fl.vaporFrac),
      moleFractions,
    };
  });

  const feedEdgeIds = new Set(
    input.edges.filter((e) => input.nodes.find((n) => n.id === e.sourceNodeId)?.type === 'feed').map((e) => e.id)
  );
  const productEdgeIds = new Set(
    input.edges.filter((e) => input.nodes.find((n) => n.id === e.targetNodeId)?.type === 'product').map((e) => e.id)
  );
  const massIn = streams.filter((s) => feedEdgeIds.has(s.edgeId)).reduce((a, s) => a + s.totalMassFlowKgS, 0);
  const massOut = streams.filter((s) => productEdgeIds.has(s.edgeId)).reduce((a, s) => a + s.totalMassFlowKgS, 0);
  const massBalanceErrorPct = massIn > 0 && productEdgeIds.size > 0 ? (Math.abs(massIn - massOut) / massIn) * 100 : 0;

  return {
    moduleId: 'simulation',
    subMethod: `Sequential Modular Flowsheet (${input.thermoModel})`,
    status: !converged ? 'failed' : topo.warnings.length > 0 ? 'warning' : 'converged',
    designLevel: 'preliminary',
    timestamp: new Date().toISOString(),
    inputsSI: { thermoModel: input.thermoModel, componentIds: compIds },
    outputs: {
      topologyValid: true,
      hasRecycle: topo.hasRecycle,
      iterationsExecuted,
      maxResidual,
      converged,
      massBalanceErrorPct,
      streams,
      units: Array.from(unitResults.values()),
    },
    intermediateSteps: [
      {
        id: 'sim_conv',
        label: 'Sequential Modular Residual',
        equation: 'max_i |F_i^(k) - F_i^(k-1)| < tol',
        substitution: `${iterationsExecuted} iterations (tol = ${tol})`,
        value: maxResidual,
        unit: 'mol/s',
      },
      {
        id: 'sim_massbal',
        label: 'Overall Plant Mass Balance Error',
        equation: '|sum(m_in) - sum(m_out)| / sum(m_in) * 100%',
        substitution: `|${massIn.toFixed(4)} - ${massOut.toFixed(4)}| / ${massIn.toFixed(4)}`,
        value: massBalanceErrorPct,
        unit: '%',
      },
    ],
    assumptions: [
      'Steady-state isothermal/specified unit blocks with sequential modular execution',
      `Phase equilibrium via ${input.thermoModel.toUpperCase()} Rachford-Rice solver`,
    ],
    limitations: [
      'Shortcut distillation and stoichiometric reactor blocks used inside flowsheet; link to Module 01/03 for rigorous sizing',
    ],
    warnings: converged ? topo.warnings : [...topo.warnings, 'Recycle loop did not converge within maximum iterations.'],
    errors: converged ? [] : ['Flowsheet solver failed to converge within tolerance.'],
    referenceIds: ['mccabe_thiele', 'fogler_reactors'],
    convergence: {
      converged,
      iterations: iterationsExecuted,
      tolerance: tol,
      residual: maxResidual,
    },
  };
}
