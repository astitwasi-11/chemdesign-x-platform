import React, { useState } from 'react';
import { Loader2, Play, Plus, Trash2 } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { FittingEntry, FluidFlowOutputs } from '../../engine/fluidFlow';
import { CalculationEnvelope } from '../../engine/types';
import {
  EnvelopeDiagnosticsPanel,
  ModuleWorkflowHeader,
  ScientificPlot,
  UnitNumberInput,
} from '../EngineeringUI';

export const FluidFlowModule: React.FC = () => {
  const { activeProject, runCalculationApi, recordCalculation } = useWorkspace();
  const [activeStep, setActiveStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState('');
  const [savedFlag, setSavedFlag] = useState(false);

  const [flowUnit, setFlowUnit] = useState('m3/h');
  const [lenUnit, setLenUnit] = useState('m');
  const [pressUnit, setPressUnit] = useState('kPa');

  const [input, setInput] = useState({
    volumetricFlowM3S: 0.02, // 72 m3/h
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
    fittings: [
      { name: '90° Standard Elbow', kFactor: 0.75, quantity: 4 },
      { name: 'Gate Valve (Fully Open)', kFactor: 0.17, quantity: 2 },
      { name: 'Swing Check Valve', kFactor: 2.0, quantity: 1 },
    ] as FittingEntry[],
    pumpEfficiency: 0.75,
    motorEfficiency: 0.92,
    pumpShutoffHeadM: 48,
    pumpRatedFlowM3S: 0.02,
    pumpRatedHeadM: 36,
    pumpNPSHrM: 3.5,
  });

  const [result, setResult] = useState<CalculationEnvelope<FluidFlowOutputs> | null>(null);

  const handleRun = async () => {
    setLoading(true);
    setApiError('');
    setSavedFlag(false);
    setActiveStep(4);
    try {
      const res = await runCalculationApi<FluidFlowOutputs>('fluid-flow', input);
      setResult(res);
      setActiveStep(5);
    } catch (e) {
      setApiError(e instanceof Error ? e.message : 'Hydraulic calculation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <ModuleWorkflowHeader
        moduleCode="Module 04 · Fluid Flow & Hydraulic Design"
        title="Pipeline Hydraulics & Centrifugal Pump System"
        subtitle="Colebrook-White friction factor, Darcy-Weisbach head loss, Crane minor fittings, NPSHa cavitation check, and pump operating point."
        activeStep={activeStep}
        onSelectStep={setActiveStep}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 border border-slate-200 dark:border-slate-800 rounded-xl p-5 bg-white dark:bg-slate-900 space-y-4">
          <UnitNumberInput
            label="Volumetric Flowrate"
            symbol="Q"
            description="Design pumping capacity"
            quantity="volumetric_flow"
            siValue={input.volumetricFlowM3S}
            unitKey={flowUnit}
            onUnitChange={setFlowUnit}
            onSiValueChange={(v) => setInput({ ...input, volumetricFlowM3S: v })}
          />

          <div className="grid grid-cols-2 gap-3">
            <UnitNumberInput
              label="Pipe Inner Diameter"
              symbol="D"
              description="Internal pipe diameter"
              quantity="length"
              siValue={input.pipeDiameterM}
              unitKey={lenUnit}
              onUnitChange={setLenUnit}
              onSiValueChange={(v) => setInput({ ...input, pipeDiameterM: v })}
            />
            <UnitNumberInput
              label="Equivalent Pipe Length"
              symbol="L"
              description="Total straight pipe run"
              quantity="length"
              siValue={input.pipeLengthM}
              unitKey={lenUnit}
              onUnitChange={setLenUnit}
              onSiValueChange={(v) => setInput({ ...input, pipeLengthM: v })}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <UnitNumberInput
              label="Suction Vessel Pressure"
              symbol="P_1"
              description="Absolute suction pressure"
              quantity="pressure"
              siValue={input.suctionPressurePa}
              unitKey={pressUnit}
              onUnitChange={setPressUnit}
              onSiValueChange={(v) => setInput({ ...input, suctionPressurePa: v })}
            />
            <UnitNumberInput
              label="Discharge Pressure"
              symbol="P_2"
              description="Target absolute discharge"
              quantity="pressure"
              siValue={input.dischargePressurePa}
              unitKey={pressUnit}
              onUnitChange={setPressUnit}
              onSiValueChange={(v) => setInput({ ...input, dischargePressurePa: v })}
            />
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">Static Lift (m)</label>
              <input
                type="number"
                step={0.5}
                value={input.staticLiftM}
                onChange={(e) => setInput({ ...input, staticLiftM: Number(e.target.value) })}
                className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Density (kg/m³)</label>
              <input
                type="number"
                value={input.fluidDensityKgM3}
                onChange={(e) => setInput({ ...input, fluidDensityKgM3: Number(e.target.value) })}
                className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Viscosity (Pa·s)</label>
              <input
                type="number"
                step={0.0001}
                value={input.fluidViscosityPaS}
                onChange={(e) => setInput({ ...input, fluidViscosityPaS: Number(e.target.value) })}
                className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          {/* Fittings Table */}
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Valves & Fittings (K-Factors)
              </span>
              <button
                type="button"
                onClick={() =>
                  setInput({
                    ...input,
                    fittings: [...input.fittings, { name: 'Fitting', kFactor: 0.5, quantity: 1 }],
                  })
                }
                className="text-xs text-cyan-700 dark:text-cyan-400 inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Fitting
              </button>
            </div>
            {input.fittings.map((f, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center text-xs">
                <input
                  type="text"
                  value={f.name}
                  onChange={(e) => {
                    const next = [...input.fittings];
                    next[idx] = { ...f, name: e.target.value };
                    setInput({ ...input, fittings: next });
                  }}
                  className="col-span-6 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <input
                  type="number"
                  step={0.05}
                  value={f.kFactor}
                  onChange={(e) => {
                    const next = [...input.fittings];
                    next[idx] = { ...f, kFactor: Number(e.target.value) };
                    setInput({ ...input, fittings: next });
                  }}
                  className="col-span-3 px-2 py-1 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <input
                  type="number"
                  min={0}
                  value={f.quantity}
                  onChange={(e) => {
                    const next = [...input.fittings];
                    next[idx] = { ...f, quantity: Number(e.target.value) };
                    setInput({ ...input, fittings: next });
                  }}
                  className="col-span-2 px-2 py-1 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <button
                  type="button"
                  onClick={() =>
                    setInput({
                      ...input,
                      fittings: input.fittings.filter((_, i) => i !== idx),
                    })
                  }
                  className="col-span-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label className="block font-semibold mb-1">Pump Shutoff H0 (m)</label>
              <input
                type="number"
                value={input.pumpShutoffHeadM}
                onChange={(e) => setInput({ ...input, pumpShutoffHeadM: Number(e.target.value) })}
                className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Rated Head (m)</label>
              <input
                type="number"
                value={input.pumpRatedHeadM}
                onChange={(e) => setInput({ ...input, pumpRatedHeadM: Number(e.target.value) })}
                className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Vendor NPSHr (m)</label>
              <input
                type="number"
                step={0.1}
                value={input.pumpNPSHrM}
                onChange={(e) => setInput({ ...input, pumpNPSHrM: Number(e.target.value) })}
                className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          {apiError && <p className="text-xs text-rose-700 dark:text-rose-400">{apiError}</p>}

          <button
            type="button"
            onClick={handleRun}
            disabled={loading}
            className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-600 rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            {loading ? 'Solving Hydraulics...' : 'Run Hydraulic & Pump Analysis'}
          </button>
        </div>

        <div className="lg:col-span-7 space-y-6">
          {!result ? (
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center bg-white dark:bg-slate-900">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Configure pipeline geometry and pump curve to evaluate hydraulics
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Solves Colebrook-White friction factor, Darcy-Weisbach head losses, shaft power, NPSHa margin, and operating point intersection.
              </p>
            </div>
          ) : (
            <>
              {result.status !== 'failed' && (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { label: 'Total Dynamic Head', val: result.outputs.totalDynamicHeadM.toFixed(2), unit: 'm' },
                      { label: 'Flow Velocity', val: result.outputs.velocityMS.toFixed(2), unit: `m/s (${result.outputs.flowRegime})` },
                      { label: 'Shaft Power', val: (result.outputs.shaftPowerW / 1000).toFixed(2), unit: `kW (Motor ${(result.outputs.motorPowerW / 1000).toFixed(2)} kW)` },
                      { label: 'NPSHa Available', val: result.outputs.npshAvailableM.toFixed(2), unit: result.outputs.cavitationMarginM !== null ? `m (+${result.outputs.cavitationMarginM.toFixed(1)}m margin)` : 'm' },
                    ].map((k) => (
                      <div key={k.label} className="border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 bg-white dark:bg-slate-900">
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{k.label}</p>
                        <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">{k.val}</p>
                        <p className="text-[11px] font-mono text-cyan-700 dark:text-cyan-400">{k.unit}</p>
                      </div>
                    ))}
                  </div>

                  <ScientificPlot
                    title="System Head Curve vs Centrifugal Pump Curve"
                    xLabel="Volumetric Flowrate Q (m³/h)"
                    yLabel="Total Head H (m)"
                    series={[
                      {
                        id: 'sys',
                        label: 'System Resistance Curve',
                        color: '#0f172a',
                        points: result.outputs.systemAndPumpCurves.map((p) => ({
                          x: p.flowM3S * 3600,
                          y: p.systemHeadM,
                        })),
                      },
                      {
                        id: 'pump',
                        label: 'Pump Characteristic Curve',
                        color: '#0891b2',
                        points: result.outputs.systemAndPumpCurves
                          .filter((p) => p.pumpHeadM !== null)
                          .map((p) => ({
                            x: p.flowM3S * 3600,
                            y: p.pumpHeadM as number,
                          })),
                      },
                    ]}
                  />
                </>
              )}

              <EnvelopeDiagnosticsPanel
                envelope={result as unknown as CalculationEnvelope<Record<string, unknown>, unknown>}
                title="Pipeline & Centrifugal Pump Hydraulics"
                projectTitle={activeProject.name}
                metrics={
                  result.status !== 'failed'
                    ? [
                        { label: 'Reynolds Number', value: result.outputs.reynoldsNumber.toFixed(0), unit: '-' },
                        { label: 'Darcy Friction Factor', value: result.outputs.darcyFrictionFactor.toFixed(5), unit: '-' },
                        { label: 'Total Friction Loss', value: result.outputs.totalFrictionLossM.toFixed(2), unit: 'm' },
                        { label: 'Total Dynamic Head', value: result.outputs.totalDynamicHeadM.toFixed(2), unit: 'm' },
                        { label: 'Shaft Power', value: (result.outputs.shaftPowerW / 1000).toFixed(2), unit: 'kW' },
                        { label: 'NPSHa', value: result.outputs.npshAvailableM.toFixed(2), unit: 'm' },
                      ]
                    : []
                }
                savedFlag={savedFlag}
                onSaveToProject={() => {
                  recordCalculation(
                    'fluid_flow',
                    'Centrifugal Pump P-101',
                    `TDH=${result.outputs.totalDynamicHeadM.toFixed(1)} m, Power=${(result.outputs.shaftPowerW / 1000).toFixed(1)} kW`,
                    result as unknown as CalculationEnvelope<Record<string, unknown>, unknown>,
                    'P-101'
                  );
                  setSavedFlag(true);
                }}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
};
