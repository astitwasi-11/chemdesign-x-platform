import {
  runAbsorption,
  runAdsorption,
  runBinaryDistillation,
  runLiquidExtraction,
  runMulticomponentFUG,
} from './separation';
import { runHeatExchangerDesign } from './heatTransfer';
import { runReactorDesign } from './reactor';
import { runFluidFlowDesign } from './fluidFlow';
import { runFlowsheetSimulation } from './simulation';
import { runGaussianDispersion, runReliefSizing } from './safety';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function dispatchCalculation(engine: string, payload: any): { status: number; body: unknown } {
  if (!payload || typeof payload !== 'object') {
    return { status: 400, body: { error: 'Request body must be a valid JSON object.' } };
  }

  try {
    switch (engine) {
      case 'binary-distillation':
        return { status: 200, body: runBinaryDistillation(payload) };
      case 'multicomponent-distillation':
        return { status: 200, body: runMulticomponentFUG(payload) };
      case 'absorption':
        return { status: 200, body: runAbsorption(payload) };
      case 'extraction':
        return { status: 200, body: runLiquidExtraction(payload) };
      case 'adsorption':
        return { status: 200, body: runAdsorption(payload) };
      case 'heat-exchanger':
        return { status: 200, body: runHeatExchangerDesign(payload) };
      case 'reactor':
        return { status: 200, body: runReactorDesign(payload) };
      case 'fluid-flow':
        return { status: 200, body: runFluidFlowDesign(payload) };
      case 'simulation':
        return { status: 200, body: runFlowsheetSimulation(payload) };
      case 'relief-sizing':
        return { status: 200, body: runReliefSizing(payload) };
      case 'gaussian-dispersion':
        return { status: 200, body: runGaussianDispersion(payload) };
      default:
        return { status: 404, body: { error: `Unknown calculation engine "${engine}".` } };
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected engineering solver failure.';
    return { status: 422, body: { error: message } };
  }
}
