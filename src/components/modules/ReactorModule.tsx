import React, { useState } from 'react';
import { Loader2, Play } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { ReactorOutputs, ReactorType } from '../../engine/reactor';
import { CalculationEnvelope } from '../../engine/types';
import {
  EnvelopeDiagnosticsPanel,
  ModuleWorkflowHeader,
  ScientificPlot,
  UnitNumberInput,
} from '../EngineeringUI';

export const ReactorModule: React.FC = () => {
  const { activeProject, runCalculationApi, recordCalculation } = useWorkspace();
  const [activeStep, setActiveStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState('');
  const [savedFlag, setSavedFlag] = useState(false);

  const [flowUnit, setFlowUnit] = useState('m3/s');
  const [tempUnit, setTempUnit] = useState('C');
  const [concUnit, setConcUnit] = useState('mol/L');

  const [input, setInput] = useState({
    reactorType: 'pfr' as ReactorType,
    thermalMode: 'non_isothermal_jacketed' as 'isothermal' | 'non_isothermal_jacketed',
    preExponentialK0: 1.5e6,
    activationEnergyJPerMol: 52000,
    reactionOrderA: 1,
    reactionOrderB: 0,
    kineticSourceLabel: 'User-specified 1st-order Arrhenius kinetics',
    volumetricFlowM3S: 0.015,
    ca0MolM3: 1500,
    cb0MolM3: 0,
    stoichRatioBPerA: 0,
    targetConversion: 0.85,
    numCstrTanks: 3,
    inletTempK: 340.15,
    deltaHRxnJPerMol: -42000,
    fluidDensityKgM3: 920,
    fluidCpJPerKgK: 2100,
    jacketTempK: 325.15,
    uaPerVolumeWPerM3K: 650,
  });

  const [result, setResult] = useState<CalculationEnvelope<ReactorOutputs> | null>(null);

  const handleRun = async () => {
    setLoading(true);
    setApiError('');
    setSavedFlag(false);
    setActiveStep(4);
    try {
      const res = await runCalculationApi<ReactorOutputs>('reactor', input);
      setResult(res);
      setActiveStep(5);
    } catch (e) {
      setApiError(e instanceof Error ? e.message : 'Reactor calculation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <ModuleWorkflowHeader
        moduleCode="Module 03 · Chemical Reactor Design"
        title="Ideal & Non-Isothermal Reactor Sizing"
        subtitle="Arrhenius kinetics, Batch, CSTR, Multi-CSTR cascade, and RK4 Plug Flow Reactor energy/mole balances."
        activeStep={activeStep}
        onSelectStep={setActiveStep}
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { id: 'pfr', label: 'Plug Flow Reactor (PFR)', desc: 'Tubular RK4 integration' },
          { id: 'cstr', label: 'Single CSTR', desc: 'Backmixed stirred tank' },
          { id: 'multi_cstr', label: 'Multi-CSTR Cascade', desc: 'N equal tanks in series' },
          { id: 'batch', label: 'Batch Reactor', desc: 'Unsteady reaction time' },
        ].map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => {
              setInput({ ...input, reactorType: r.id as ReactorType });
              setActiveStep(2);
            }}
            className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
              input.reactorType === r.id
                ? 'border-cyan-700 bg-cyan-50/60 dark:bg-cyan-950/30 dark:border-cyan-500'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
            }`}
          >
            <p className="text-xs font-semibold text-slate-900 dark:text-white">{r.label}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{r.desc}</p>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 border border-slate-200 dark:border-slate-800 rounded-xl p-5 bg-white dark:bg-slate-900 space-y-4">
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">Thermal Mode</label>
              <select
                value={input.thermalMode}
                onChange={(e) =>
                  setInput({ ...input, thermalMode: e.target.value as 'isothermal' | 'non_isothermal_jacketed' })
                }
                disabled={input.reactorType !== 'pfr'}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 disabled:opacity-60"
              >
                <option value="isothermal">Isothermal</option>
                <option value="non_isothermal_jacketed">Non-Isothermal Jacketed (PFR)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Target Conversion X</label>
              <input
                type="number"
                step={0.02}
                min={0.01}
                max={0.99}
                value={input.targetConversion}
                onChange={(e) => setInput({ ...input, targetConversion: Number(e.target.value) })}
                className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          <UnitNumberInput
            label={input.reactorType === 'batch' ? 'Batch Liquid Volume' : 'Volumetric Feed Flow'}
            symbol={input.reactorType === 'batch' ? 'V_b' : 'v_0'}
            description={input.reactorType === 'batch' ? 'Reactor charge volume' : 'Inlet volumetric flowrate'}
            quantity={input.reactorType === 'batch' ? 'volume' : 'volumetric_flow'}
            siValue={input.volumetricFlowM3S}
            unitKey={input.reactorType === 'batch' ? 'm3' : flowUnit}
            onUnitChange={setFlowUnit}
            onSiValueChange={(v) => setInput({ ...input, volumetricFlowM3S: v })}
          />

          <UnitNumberInput
            label="Inlet Reactant Concentration"
            symbol="C_A0"
            description="Limiting reactant A concentration"
            quantity="concentration"
            siValue={input.ca0MolM3}
            unitKey={concUnit}
            onUnitChange={setConcUnit}
            onSiValueChange={(v) => setInput({ ...input, ca0MolM3: v })}
          />

          <UnitNumberInput
            label="Inlet Temperature"
            symbol="T_0"
            description="Reactor feed temperature"
            quantity="temperature_abs"
            siValue={input.inletTempK}
            unitKey={tempUnit}
            onUnitChange={setTempUnit}
            onSiValueChange={(v) => setInput({ ...input, inletTempK: v })}
          />

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">Pre-exponential k0</label>
              <input
                type="number"
                value={input.preExponentialK0}
                onChange={(e) => setInput({ ...input, preExponentialK0: Number(e.target.value) })}
                className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Activation Energy Ea (J/mol)</label>
              <input
                type="number"
                step={1000}
                value={input.activationEnergyJPerMol}
                onChange={(e) => setInput({ ...input, activationEnergyJPerMol: Number(e.target.value) })}
                className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Order in A (n)</label>
              <input
                type="number"
                step={0.5}
                value={input.reactionOrderA}
                onChange={(e) => setInput({ ...input, reactionOrderA: Number(e.target.value) })}
                className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">ΔH_rxn (J/mol)</label>
              <input
                type="number"
                step={1000}
                value={input.deltaHRxnJPerMol}
                onChange={(e) => setInput({ ...input, deltaHRxnJPerMol: Number(e.target.value) })}
                className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          {input.reactorType === 'multi_cstr' && (
            <div className="text-xs">
              <label className="block font-semibold mb-1">Number of CSTR Stages (N)</label>
              <input
                type="number"
                min={2}
                max={20}
                value={input.numCstrTanks}
                onChange={(e) => setInput({ ...input, numCstrTanks: Number(e.target.value) })}
                className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          )}

          <div className="text-xs">
            <label className="block font-semibold mb-1">Kinetic Parameter Source (Required Traceability)</label>
            <input
              type="text"
              value={input.kineticSourceLabel}
              onChange={(e) => setInput({ ...input, kineticSourceLabel: e.target.value })}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>

          {apiError && <p className="text-xs text-rose-700 dark:text-rose-400">{apiError}</p>}

          <button
            type="button"
            onClick={handleRun}
            disabled={loading}
            className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-600 rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            {loading ? 'Integrating Reactor Equations...' : 'Run Reactor Sizing'}
          </button>
        </div>

        <div className="lg:col-span-7 space-y-6">
          {!result ? (
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center bg-white dark:bg-slate-900">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Supply kinetic constants and target conversion to size reactor
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Solves mole and energy balances to compute reactor volume, space time, heat exchange duty, and conversion/temperature profiles.
              </p>
            </div>
          ) : (
            <>
              {result.status !== 'failed' && (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { label: 'Reactor Volume', val: result.outputs.reactorVolumeM3.toFixed(3), unit: 'm³' },
                      { label: input.reactorType === 'batch' ? 'Batch Time' : 'Space Time (τ)', val: (result.outputs.residenceTimeS / 60).toFixed(2), unit: 'min' },
                      { label: 'Outlet Temp', val: (result.outputs.outletTempK - 273.15).toFixed(1), unit: '°C' },
                      { label: 'Heat Duty', val: (result.outputs.heatDutyW / 1000).toFixed(1), unit: 'kW' },
                    ].map((k) => (
                      <div key={k.label} className="border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 bg-white dark:bg-slate-900">
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{k.label}</p>
                        <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">{k.val}</p>
                        <p className="text-[11px] font-mono text-cyan-700 dark:text-cyan-400">{k.unit}</p>
                      </div>
                    ))}
                  </div>

                  <ScientificPlot
                    title="Reactor Conversion Profile"
                    xLabel={input.reactorType === 'batch' ? 'Batch Reaction Time (s)' : 'Cumulative Reactor Volume (m³)'}
                    yLabel="Fractional Conversion (X)"
                    yDomain={[0, 1]}
                    series={[
                      {
                        id: 'conv',
                        label: 'Conversion X',
                        color: '#0891b2',
                        markers: true,
                        points: result.outputs.profile.map((p) => ({ x: p.coordinate, y: p.conversion })),
                      },
                    ]}
                  />

                  <ScientificPlot
                    title="Reactor Temperature Profile"
                    xLabel={input.reactorType === 'batch' ? 'Batch Reaction Time (s)' : 'Cumulative Reactor Volume (m³)'}
                    yLabel="Reactor Temperature (°C)"
                    aspectHeight={250}
                    series={[
                      {
                        id: 'temp',
                        label: 'Fluid Temperature (°C)',
                        color: '#dc2626',
                        markers: true,
                        points: result.outputs.profile.map((p) => ({ x: p.coordinate, y: p.tempC })),
                      },
                    ]}
                  />
                </>
              )}

              <EnvelopeDiagnosticsPanel
                envelope={result as unknown as CalculationEnvelope<Record<string, unknown>, unknown>}
                title={`Reactor Sizing (${input.reactorType.toUpperCase()})`}
                projectTitle={activeProject.name}
                metrics={
                  result.status !== 'failed'
                    ? [
                        { label: 'Reactor Volume', value: result.outputs.reactorVolumeM3.toFixed(4), unit: 'm³' },
                        { label: 'Residence Time', value: result.outputs.residenceTimeS.toFixed(1), unit: 's' },
                        { label: 'Inlet Rate Constant', value: result.outputs.rateConstantAtInlet.toExponential(3), unit: 'SI' },
                        { label: 'Adiabatic ΔT', value: result.outputs.adiabaticTempRiseK.toFixed(2), unit: 'K' },
                      ]
                    : []
                }
                savedFlag={savedFlag}
                onSaveToProject={() => {
                  recordCalculation(
                    'reactor',
                    `${input.reactorType.toUpperCase()} Reactor`,
                    `V=${result.outputs.reactorVolumeM3.toFixed(2)} m³, X=${(input.targetConversion * 100).toFixed(0)}%`,
                    result as unknown as CalculationEnvelope<Record<string, unknown>, unknown>,
                    'R-101'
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
