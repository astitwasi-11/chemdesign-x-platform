import React, { useState } from 'react';
import { Loader2, Play, Plus, Trash2 } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { COMPONENT_DB } from '../../engine/thermo';
import {
  DispersionOutputs,
  HazopGuideword,
  HazopRow,
  ReliefSizingOutputs,
  evaluateComponentSafetyEnvelope,
  evaluateRiskMatrix,
} from '../../engine/safety';
import { CalculationEnvelope } from '../../engine/types';
import { EnvelopeDiagnosticsPanel, ScientificPlot } from '../EngineeringUI';

type SafetyTab = 'hazop' | 'envelope' | 'relief' | 'dispersion';

export const SafetyModule: React.FC = () => {
  const { activeProject, runCalculationApi, recordCalculation } = useWorkspace();
  const [tab, setTab] = useState<SafetyTab>('hazop');
  const [loading, setLoading] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);

  // Structured HAZOP state
  const [hazopRows, setHazopRows] = useState<HazopRow[]>([
    {
      id: 'hz-1',
      node: 'Node 1: Overhead Condenser E-101',
      designIntention: 'Condense 10 mol/s benzene-toluene vapor at 101.3 kPa',
      parameter: 'Cooling Water Flow',
      guideword: 'NO / NONE',
      deviation: 'No cooling water flow to E-101',
      causes: 'Cooling water pump trip or isolation valve closed',
      consequences: 'Loss of condensation, column overpressure above MAWP',
      safeguards: 'High pressure alarm PAH-101, PSV-101 relief valve to flare',
      likelihood: 2,
      severity: 4,
      recommendations: 'Verify PSV-101 capacity for blocked-cooling-water fire/loss scenario',
      actionOwner: 'Process Safety Lead',
      actionStatus: 'Open',
    },
  ]);

  // Operating envelope check
  const [envCompId, setEnvCompId] = useState('benzene');
  const [envTempC, setEnvTempC] = useState(85);
  const [envPressBar, setEnvPressBar] = useState(2.2);
  const [envMawpBar, setEnvMawpBar] = useState(5.0);
  const [envMaxTempC, setEnvMaxTempC] = useState(150);
  const envChecks = evaluateComponentSafetyEnvelope(
    envCompId,
    envTempC,
    envPressBar,
    envMawpBar,
    envMaxTempC
  );

  // Relief Sizing
  const [reliefInput, setReliefInput] = useState({
    phase: 'gas_vapor' as 'gas_vapor' | 'liquid',
    massFlowKgS: 2.5,
    setPressurePa: 1000000,
    backPressurePa: 101325,
    relievingTempK: 380,
    molarMassGPerMol: 78.11,
    compressibilityZ: 0.95,
    heatCapacityRatioK: 1.12,
    liquidDensityKgM3: 876,
  });
  const [reliefResult, setReliefResult] = useState<CalculationEnvelope<ReliefSizingOutputs> | null>(null);

  // Gaussian Dispersion
  const [dispInput, setDispInput] = useState({
    releaseRateKgS: 0.5,
    windSpeedMS: 3.0,
    releaseHeightM: 10,
    stabilityClass: 'D' as 'A' | 'B' | 'C' | 'D' | 'E' | 'F',
    molarMassGPerMol: 78.11,
    ambientTempK: 298.15,
    thresholdPpm: 500,
  });
  const [dispResult, setDispResult] = useState<CalculationEnvelope<DispersionOutputs> | null>(null);

  const runRelief = async () => {
    setLoading(true);
    setSavedFlag(false);
    try {
      const res = await runCalculationApi<ReliefSizingOutputs>('relief-sizing', reliefInput);
      setReliefResult(res);
    } finally {
      setLoading(false);
    }
  };

  const runDispersion = async () => {
    setLoading(true);
    setSavedFlag(false);
    try {
      const res = await runCalculationApi<DispersionOutputs>('gaussian-dispersion', dispInput);
      setDispResult(res);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
        <p className="text-xs font-mono uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
          Module 06 · Industrial Process Safety
        </p>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
          HAZOP, Operating Envelope & Preliminary Safety Screening
        </h1>
        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
          Notice: Automated safety tools are for preliminary engineering screening only and do not constitute an approved HAZOP study or certified ASME/API relief design.
        </p>
      </div>

      {/* Sub-module tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'hazop', label: '01. HAZOP Worksheet & Risk Matrix' },
          { id: 'envelope', label: '02. Chemical & Operating Limits' },
          { id: 'relief', label: '03. API 520 Relief Screening' },
          { id: 'dispersion', label: '04. Gaussian Plume Dispersion' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as SafetyTab)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
              tab === t.id
                ? 'bg-cyan-700 text-white border-cyan-700'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'hazop' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Structured Guideword HAZOP Log
            </h2>
            <button
              type="button"
              onClick={() =>
                setHazopRows([
                  ...hazopRows,
                  {
                    id: `hz-${Date.now()}`,
                    node: 'Node 2: Reactor R-101',
                    designIntention: 'Maintain reaction temperature below 120 °C',
                    parameter: 'Temperature',
                    guideword: 'MORE',
                    deviation: 'High reactor temperature',
                    causes: 'Jacket coolant loss',
                    consequences: 'Exothermic thermal runaway',
                    safeguards: 'TAHH-101 emergency quench',
                    likelihood: 2,
                    severity: 5,
                    recommendations: 'Evaluate emergency relief for runaway scenario',
                    actionOwner: 'Safety Engineer',
                    actionStatus: 'Open',
                  },
                ])
              }
              className="px-3 py-1.5 text-xs font-semibold bg-cyan-700 text-white rounded-lg inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add HAZOP Node Row
            </button>
          </div>

          <div className="space-y-3">
            {hazopRows.map((row, idx) => {
              const risk = evaluateRiskMatrix(row.likelihood, row.severity);
              return (
                <div
                  key={row.id}
                  className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-white dark:bg-slate-900 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                    <input
                      type="text"
                      value={row.node}
                      onChange={(e) => {
                        const next = [...hazopRows];
                        next[idx] = { ...row, node: e.target.value };
                        setHazopRows(next);
                      }}
                      className="font-semibold text-sm bg-transparent text-slate-900 dark:text-white w-72 focus:outline-none"
                    />
                    <div className="flex items-center gap-3">
                      <span
                        className={`font-mono font-semibold ${
                          risk.level === 'Critical'
                            ? 'text-rose-700 dark:text-rose-400'
                            : risk.level === 'High'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        Risk Score: {risk.score} ({risk.level})
                      </span>
                      <button
                        type="button"
                        onClick={() => setHazopRows(hazopRows.filter((r) => r.id !== row.id))}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">Parameter</label>
                      <input
                        type="text"
                        value={row.parameter}
                        onChange={(e) => {
                          const next = [...hazopRows];
                          next[idx] = { ...row, parameter: e.target.value };
                          setHazopRows(next);
                        }}
                        className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">Guideword</label>
                      <select
                        value={row.guideword}
                        onChange={(e) => {
                          const next = [...hazopRows];
                          next[idx] = { ...row, guideword: e.target.value as HazopGuideword };
                          setHazopRows(next);
                        }}
                        className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      >
                        {['NO / NONE', 'MORE', 'LESS', 'AS WELL AS', 'PART OF', 'REVERSE', 'OTHER THAN'].map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">Likelihood (1–5)</label>
                      <input
                        type="number"
                        min={1}
                        max={5}
                        value={row.likelihood}
                        onChange={(e) => {
                          const next = [...hazopRows];
                          next[idx] = { ...row, likelihood: Number(e.target.value) as 1 | 2 | 3 | 4 | 5 };
                          setHazopRows(next);
                        }}
                        className="w-full px-2.5 py-1.5 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">Severity (1–5)</label>
                      <input
                        type="number"
                        min={1}
                        max={5}
                        value={row.severity}
                        onChange={(e) => {
                          const next = [...hazopRows];
                          next[idx] = { ...row, severity: Number(e.target.value) as 1 | 2 | 3 | 4 | 5 };
                          setHazopRows(next);
                        }}
                        className="w-full px-2.5 py-1.5 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">Deviation & Causes</label>
                      <textarea
                        rows={2}
                        value={row.causes}
                        onChange={(e) => {
                          const next = [...hazopRows];
                          next[idx] = { ...row, causes: e.target.value };
                          setHazopRows(next);
                        }}
                        className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">Consequences</label>
                      <textarea
                        rows={2}
                        value={row.consequences}
                        onChange={(e) => {
                          const next = [...hazopRows];
                          next[idx] = { ...row, consequences: e.target.value };
                          setHazopRows(next);
                        }}
                        className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">Safeguards & Recommendations</label>
                      <textarea
                        rows={2}
                        value={row.recommendations}
                        onChange={(e) => {
                          const next = [...hazopRows];
                          next[idx] = { ...row, recommendations: e.target.value };
                          setHazopRows(next);
                        }}
                        className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'envelope' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 border border-slate-200 dark:border-slate-800 rounded-xl p-5 bg-white dark:bg-slate-900 space-y-4 text-xs">
            <div>
              <label className="block font-semibold mb-1">Process Chemical</label>
              <select
                value={envCompId}
                onChange={(e) => setEnvCompId(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {Object.values(COMPONENT_DB).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.formula})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Operating Temp (°C)</label>
                <input
                  type="number"
                  value={envTempC}
                  onChange={(e) => setEnvTempC(Number(e.target.value))}
                  className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Operating Pressure (bar)</label>
                <input
                  type="number"
                  step={0.1}
                  value={envPressBar}
                  onChange={(e) => setEnvPressBar(Number(e.target.value))}
                  className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Vessel MAWP (bar)</label>
                <input
                  type="number"
                  step={0.5}
                  value={envMawpBar}
                  onChange={(e) => setEnvMawpBar(Number(e.target.value))}
                  className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Design Max Temp (°C)</label>
                <input
                  type="number"
                  value={envMaxTempC}
                  onChange={(e) => setEnvMaxTempC(Number(e.target.value))}
                  className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-3">
            {envChecks.map((chk) => (
              <div
                key={chk.check}
                className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-white dark:bg-slate-900 flex items-start justify-between gap-4 text-xs"
              >
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">{chk.check}</p>
                  <p className="text-slate-600 dark:text-slate-400 mt-1">{chk.detail}</p>
                </div>
                <span
                  className={`font-mono font-semibold shrink-0 ${
                    chk.status === 'Exceedance'
                      ? 'text-rose-700 dark:text-rose-400'
                      : chk.status === 'Warning'
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {chk.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'relief' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 border border-slate-200 dark:border-slate-800 rounded-xl p-5 bg-white dark:bg-slate-900 space-y-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">Relieving Fluid Phase</label>
              <select
                value={reliefInput.phase}
                onChange={(e) => setReliefInput({ ...reliefInput, phase: e.target.value as 'gas_vapor' | 'liquid' })}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="gas_vapor">Gas / Vapor (Critical Choked Nozzle)</option>
                <option value="liquid">Incompressible Liquid</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Mass Flow W (kg/s)</label>
                <input
                  type="number"
                  step={0.1}
                  value={reliefInput.massFlowKgS}
                  onChange={(e) => setReliefInput({ ...reliefInput, massFlowKgS: Number(e.target.value) })}
                  className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Set Pressure (Pa g)</label>
                <input
                  type="number"
                  step={50000}
                  value={reliefInput.setPressurePa}
                  onChange={(e) => setReliefInput({ ...reliefInput, setPressurePa: Number(e.target.value) })}
                  className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Relieving Temp (K)</label>
                <input
                  type="number"
                  value={reliefInput.relievingTempK}
                  onChange={(e) => setReliefInput({ ...reliefInput, relievingTempK: Number(e.target.value) })}
                  className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Molar Mass (g/mol)</label>
                <input
                  type="number"
                  value={reliefInput.molarMassGPerMol}
                  onChange={(e) => setReliefInput({ ...reliefInput, molarMassGPerMol: Number(e.target.value) })}
                  className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={runRelief}
              disabled={loading}
              className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-cyan-700 hover:bg-cyan-800 rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              Run API 520 Screening Sizing
            </button>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {reliefResult && (
              <>
                <div className="grid grid-cols-3 gap-3">
                  <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 bg-white dark:bg-slate-900">
                    <p className="text-[11px] text-slate-500">Required Area</p>
                    <p className="text-xl font-bold font-mono">{reliefResult.outputs.orificeAreaMm2.toFixed(1)} mm²</p>
                  </div>
                  <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 bg-white dark:bg-slate-900">
                    <p className="text-[11px] text-slate-500">API 526 Orifice</p>
                    <p className="text-xl font-bold font-mono text-cyan-700 dark:text-cyan-400">
                      Letter {reliefResult.outputs.recommendedApiOrificeLetter} ({reliefResult.outputs.recommendedApiAreaMm2} mm²)
                    </p>
                  </div>
                  <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 bg-white dark:bg-slate-900">
                    <p className="text-[11px] text-slate-500">Regime</p>
                    <p className="text-sm font-semibold mt-1">{reliefResult.outputs.flowRegime}</p>
                  </div>
                </div>
                <EnvelopeDiagnosticsPanel
                  envelope={reliefResult as unknown as CalculationEnvelope<Record<string, unknown>, unknown>}
                  title="API 520 Relief Screening"
                  projectTitle={activeProject.name}
                  metrics={[
                    { label: 'Required Area', value: reliefResult.outputs.orificeAreaMm2.toFixed(2), unit: 'mm²' },
                    { label: 'API 526 Orifice', value: reliefResult.outputs.recommendedApiOrificeLetter, unit: `${reliefResult.outputs.recommendedApiAreaMm2} mm²` },
                  ]}
                  savedFlag={savedFlag}
                  onSaveToProject={() => {
                    recordCalculation(
                      'safety',
                      'PSV-101 Relief Screening',
                      `Orifice ${reliefResult.outputs.recommendedApiOrificeLetter} (${reliefResult.outputs.orificeAreaMm2.toFixed(0)} mm²)`,
                      reliefResult as unknown as CalculationEnvelope<Record<string, unknown>, unknown>,
                      'PSV-101'
                    );
                    setSavedFlag(true);
                  }}
                />
              </>
            )}
          </div>
        </div>
      )}

      {tab === 'dispersion' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 border border-slate-200 dark:border-slate-800 rounded-xl p-5 bg-white dark:bg-slate-900 space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Release Rate (kg/s)</label>
                <input
                  type="number"
                  step={0.1}
                  value={dispInput.releaseRateKgS}
                  onChange={(e) => setDispInput({ ...dispInput, releaseRateKgS: Number(e.target.value) })}
                  className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Wind Speed (m/s)</label>
                <input
                  type="number"
                  step={0.5}
                  value={dispInput.windSpeedMS}
                  onChange={(e) => setDispInput({ ...dispInput, windSpeedMS: Number(e.target.value) })}
                  className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Stack / Release Height (m)</label>
                <input
                  type="number"
                  step={1}
                  value={dispInput.releaseHeightM}
                  onChange={(e) => setDispInput({ ...dispInput, releaseHeightM: Number(e.target.value) })}
                  className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Pasquill Stability Class</label>
                <select
                  value={dispInput.stabilityClass}
                  onChange={(e) =>
                    setDispInput({ ...dispInput, stabilityClass: e.target.value as 'A' | 'B' | 'C' | 'D' | 'E' | 'F' })
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="A">A (Very Unstable)</option>
                  <option value="B">B (Unstable)</option>
                  <option value="C">C (Slightly Unstable)</option>
                  <option value="D">D (Neutral)</option>
                  <option value="E">E (Slightly Stable)</option>
                  <option value="F">F (Stable Nighttime)</option>
                </select>
              </div>
            </div>
            <button
              type="button"
              onClick={runDispersion}
              disabled={loading}
              className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-cyan-700 hover:bg-cyan-800 rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              Run Gaussian Plume Screening
            </button>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {dispResult && dispResult.status !== 'failed' && (
              <>
                <ScientificPlot
                  title="Downwind Ground-Level Centerline Concentration"
                  xLabel="Downwind Distance x (m)"
                  yLabel="Concentration (ppm)"
                  series={[
                    {
                      id: 'plume',
                      label: `Class ${dispInput.stabilityClass} Plume (ppm)`,
                      color: '#dc2626',
                      markers: true,
                      points: dispResult.outputs.plumeProfile.map((p) => ({
                        x: p.distanceM,
                        y: p.concPpm,
                      })),
                    },
                  ]}
                />
                <EnvelopeDiagnosticsPanel
                  envelope={dispResult as unknown as CalculationEnvelope<Record<string, unknown>, unknown>}
                  title="Gaussian Dispersion Screening"
                  projectTitle={activeProject.name}
                  metrics={[
                    { label: 'Peak Ground Concentration', value: dispResult.outputs.maxCenterlineConcPpm.toFixed(1), unit: 'ppm' },
                    { label: 'Distance at Peak', value: String(dispResult.outputs.distanceAtMaxM), unit: 'm' },
                  ]}
                />
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
