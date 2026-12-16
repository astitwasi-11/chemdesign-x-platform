import React, { useState } from 'react';
import { Loader2, Play } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { COMPONENT_DB, ThermoModelId, checkThermoApplicability } from '../../engine/thermo';
import {
  AbsorptionOutputs,
  AdsorptionOutputs,
  BinaryDistillationOutputs,
  BinaryDistillationSeries,
  ExtractionOutputs,
  MulticomponentOutputs,
} from '../../engine/separation';
import { CalculationEnvelope } from '../../engine/types';
import {
  EnvelopeDiagnosticsPanel,
  ModuleWorkflowHeader,
  ScientificPlot,
  UnitNumberInput,
} from '../EngineeringUI';

type SepSubType = 'binary_distillation' | 'multicomponent_fug' | 'absorption' | 'extraction' | 'adsorption';

export const SeparationModule: React.FC = () => {
  const { activeProject, runCalculationApi, recordCalculation } = useWorkspace();
  const [subType, setSubType] = useState<SepSubType>('binary_distillation');
  const [activeStep, setActiveStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState('');
  const [savedFlag, setSavedFlag] = useState(false);

  // Unit display selections
  const [flowUnit, setFlowUnit] = useState('mol/s');
  const [pressUnit, setPressUnit] = useState('kPa');
  const [lenUnit, setLenUnit] = useState('m');

  // Binary Distillation state (Benchmark default inputs, NO pre-computed results!)
  const [binInput, setBinInput] = useState({
    lightComponentId: 'benzene',
    heavyComponentId: 'toluene',
    thermoModel: 'raoults_ideal' as ThermoModelId,
    columnType: 'tray' as 'tray' | 'packed',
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
    traySpacingM: 0.6,
    floodingFraction: 0.8,
    hetpM: 0.5,
  });

  // Multicomponent FUG state
  const [fugInput, setFugInput] = useState({
    components: [
      { name: 'Propane', feedFlowMolS: 5, alpha: 2.5, isLightKey: false, isHeavyKey: false },
      { name: 'i-Butane', feedFlowMolS: 15, alpha: 1.45, isLightKey: true, isHeavyKey: false },
      { name: 'n-Butane', feedFlowMolS: 25, alpha: 1.0, isLightKey: false, isHeavyKey: true },
      { name: 'n-Pentane', feedFlowMolS: 5, alpha: 0.42, isLightKey: false, isHeavyKey: false },
    ],
    lkRecoveryInDistillate: 0.98,
    hkRecoveryInBottoms: 0.98,
    qFeed: 1.0,
    refluxMultiplier: 1.3,
    stageEfficiency: 0.8,
  });

  // Absorption state
  const [absInput, setAbsInput] = useState({
    mode: 'absorption' as 'absorption' | 'stripping',
    gasFlowMolS: 10,
    liquidFlowMolS: 14,
    yInlet: 0.02,
    xInlet: 0.0,
    equilibriumSlopeM: 1.0,
    targetRecoveryFraction: 0.9,
    hogM: 0.8,
    columnDiameterM: 0.6,
  });

  // Extraction state
  const [extInput, setExtInput] = useState({
    feedFlowKgS: 2.0,
    solventFlowKgS: 3.0,
    xSoluteFeed: 0.12,
    targetRaffinateSolute: 0.01,
    distributionCoeffKD: 1.5,
    selectivityBeta: 12,
  });

  // Adsorption state
  const [adsInput, setAdsInput] = useState({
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

  const [binResult, setBinResult] = useState<CalculationEnvelope<BinaryDistillationOutputs, BinaryDistillationSeries> | null>(null);
  const [fugResult, setFugResult] = useState<CalculationEnvelope<MulticomponentOutputs> | null>(null);
  const [absResult, setAbsResult] = useState<CalculationEnvelope<AbsorptionOutputs> | null>(null);
  const [extResult, setExtResult] = useState<CalculationEnvelope<ExtractionOutputs> | null>(null);
  const [adsResult, setAdsResult] = useState<CalculationEnvelope<AdsorptionOutputs> | null>(null);

  const nrtlCheck = checkThermoApplicability(
    'nrtl',
    [binInput.lightComponentId, binInput.heavyComponentId],
    binInput.pressurePa
  );

  const handleRun = async () => {
    setLoading(true);
    setApiError('');
    setSavedFlag(false);
    setActiveStep(4);
    try {
      if (subType === 'binary_distillation') {
        const res = await runCalculationApi<BinaryDistillationOutputs, BinaryDistillationSeries>(
          'binary-distillation',
          binInput
        );
        setBinResult(res);
      } else if (subType === 'multicomponent_fug') {
        const res = await runCalculationApi<MulticomponentOutputs>('multicomponent-distillation', fugInput);
        setFugResult(res);
      } else if (subType === 'absorption') {
        const res = await runCalculationApi<AbsorptionOutputs>('absorption', absInput);
        setAbsResult(res);
      } else if (subType === 'extraction') {
        const res = await runCalculationApi<ExtractionOutputs>('extraction', extInput);
        setExtResult(res);
      } else {
        const res = await runCalculationApi<AdsorptionOutputs>('adsorption', adsInput);
        setAdsResult(res);
      }
      setActiveStep(5);
    } catch (e) {
      setApiError(e instanceof Error ? e.message : 'Calculation request failed.');
    } finally {
      setLoading(false);
    }
  };

  const equipmentTabs: Array<{ id: SepSubType; label: string; desc: string }> = [
    { id: 'binary_distillation', label: 'Binary Distillation', desc: 'McCabe-Thiele + Fair Hydraulics' },
    { id: 'multicomponent_fug', label: 'Multicomponent FUG', desc: 'Fenske-Underwood-Gilliland' },
    { id: 'absorption', label: 'Absorption / Stripping', desc: 'Kremser & HTU-NTU Packed' },
    { id: 'extraction', label: 'Liquid-Liquid Extraction', desc: 'Kremser Stages & Ternary' },
    { id: 'adsorption', label: 'Fixed-Bed Adsorption', desc: 'Langmuir & Thomas Curve' },
  ];

  const componentOptions = Object.values(COMPONENT_DB);

  return (
    <div className="space-y-6">
      <ModuleWorkflowHeader
        moduleCode="Module 01 · Separation Equipment Design"
        title="Mass Transfer & Separation Systems"
        subtitle="Stage-by-stage equilibrium separation, column hydraulic sizing, absorption, extraction, and adsorption."
        activeStep={activeStep}
        onSelectStep={setActiveStep}
      />

      {/* STEP 01: Equipment Selection */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {equipmentTabs.map((t) => {
          const active = subType === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setSubType(t.id);
                setActiveStep(2);
                setSavedFlag(false);
              }}
              className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                active
                  ? 'border-cyan-700 bg-cyan-50/60 dark:bg-cyan-950/30 dark:border-cyan-500'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <p className="text-xs font-semibold text-slate-900 dark:text-white">{t.label}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{t.desc}</p>
            </button>
          );
        })}
      </div>

      {/* STEP 02 & 03: Inputs & Thermo Selection */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 border border-slate-200 dark:border-slate-800 rounded-xl p-5 bg-white dark:bg-slate-900 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Process Inputs & Method
            </h2>
            <span className="text-[11px] font-mono text-slate-500">Normalized to SI</span>
          </div>

          {subType === 'binary_distillation' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Light Key Component</label>
                  <select
                    value={binInput.lightComponentId}
                    onChange={(e) => setBinInput({ ...binInput, lightComponentId: e.target.value })}
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    {componentOptions.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} (NBP {c.normalBoilingPointC}°C)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Heavy Key Component</label>
                  <select
                    value={binInput.heavyComponentId}
                    onChange={(e) => setBinInput({ ...binInput, heavyComponentId: e.target.value })}
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    {componentOptions.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} (NBP {c.normalBoilingPointC}°C)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Thermodynamic Model</label>
                  <select
                    value={binInput.thermoModel}
                    onChange={(e) => setBinInput({ ...binInput, thermoModel: e.target.value as ThermoModelId })}
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="raoults_ideal">Raoult&apos;s Law (Antoine VLE)</option>
                    <option value="nrtl" disabled={!nrtlCheck.valid}>
                      NRTL Activity {nrtlCheck.valid ? '(Verified Pair)' : '(Params Unavailable)'}
                    </option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Internals Type</label>
                  <select
                    value={binInput.columnType}
                    onChange={(e) => setBinInput({ ...binInput, columnType: e.target.value as 'tray' | 'packed' })}
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="tray">Sieve Tray Column</option>
                    <option value="packed">Packed Column (HETP)</option>
                  </select>
                </div>
              </div>

              {!nrtlCheck.valid && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Note: NRTL is disabled because verified binary parameters are only included for Ethanol–Water and Methanol–Water.
                </p>
              )}

              <UnitNumberInput
                label="Feed Molar Flowrate"
                symbol="F"
                description="Total feed stream entering column"
                quantity="molar_flow"
                siValue={binInput.feedFlowMolS}
                unitKey={flowUnit}
                onUnitChange={setFlowUnit}
                onSiValueChange={(v) => setBinInput({ ...binInput, feedFlowMolS: v })}
                minSI={0.01}
                rangeHint="> 0"
              />

              <UnitNumberInput
                label="Column Operating Pressure"
                symbol="P"
                description="Isobaric top/stage reference pressure"
                quantity="pressure"
                siValue={binInput.pressurePa}
                unitKey={pressUnit}
                onUnitChange={setPressUnit}
                onSiValueChange={(v) => setBinInput({ ...binInput, pressurePa: v })}
                minSI={5000}
                maxSI={2000000}
                rangeHint="5–2000 kPa"
              />

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Feed z_F</label>
                  <input
                    type="number"
                    step={0.01}
                    value={binInput.zFeed}
                    onChange={(e) => setBinInput({ ...binInput, zFeed: Number(e.target.value) })}
                    className="w-full px-2.5 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Distillate x_D</label>
                  <input
                    type="number"
                    step={0.005}
                    value={binInput.xDistillate}
                    onChange={(e) => setBinInput({ ...binInput, xDistillate: Number(e.target.value) })}
                    className="w-full px-2.5 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Bottoms x_B</label>
                  <input
                    type="number"
                    step={0.005}
                    value={binInput.xBottoms}
                    onChange={(e) => setBinInput({ ...binInput, xBottoms: Number(e.target.value) })}
                    className="w-full px-2.5 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Feed Quality q</label>
                  <input
                    type="number"
                    step={0.1}
                    value={binInput.qFeed}
                    onChange={(e) => setBinInput({ ...binInput, qFeed: Number(e.target.value) })}
                    className="w-full px-2.5 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Reflux Ratio R</label>
                  <input
                    type="number"
                    step={0.1}
                    value={binInput.directRefluxRatio}
                    onChange={(e) =>
                      setBinInput({
                        ...binInput,
                        useDirectRefluxRatio: true,
                        directRefluxRatio: Number(e.target.value),
                      })
                    }
                    className="w-full px-2.5 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Efficiency η</label>
                  <input
                    type="number"
                    step={0.05}
                    min={0.1}
                    max={1}
                    value={binInput.stageEfficiency}
                    onChange={(e) => setBinInput({ ...binInput, stageEfficiency: Number(e.target.value) })}
                    className="w-full px-2.5 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>

              {binInput.columnType === 'tray' ? (
                <UnitNumberInput
                  label="Tray Spacing"
                  symbol="H_t"
                  description="Vertical spacing between adjacent sieve trays"
                  quantity="length"
                  siValue={binInput.traySpacingM}
                  unitKey={lenUnit}
                  onUnitChange={setLenUnit}
                  onSiValueChange={(v) => setBinInput({ ...binInput, traySpacingM: v })}
                  minSI={0.2}
                  maxSI={1.2}
                  rangeHint="0.3–0.9 m"
                />
              ) : (
                <UnitNumberInput
                  label="Packing HETP"
                  symbol="HETP"
                  description="Height equivalent to a theoretical plate"
                  quantity="length"
                  siValue={binInput.hetpM}
                  unitKey={lenUnit}
                  onUnitChange={setLenUnit}
                  onSiValueChange={(v) => setBinInput({ ...binInput, hetpM: v })}
                  minSI={0.15}
                  maxSI={1.5}
                  rangeHint="0.3–0.8 m"
                />
              )}
            </div>
          )}

          {subType === 'multicomponent_fug' && (
            <div className="space-y-4">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Define multicomponent feed stream and designate Light Key (LK) and Heavy Key (HK) species.
              </p>
              <div className="space-y-2">
                {fugInput.components.map((c, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center text-xs">
                    <input
                      type="text"
                      value={c.name}
                      onChange={(e) => {
                        const next = [...fugInput.components];
                        next[idx] = { ...c, name: e.target.value };
                        setFugInput({ ...fugInput, components: next });
                      }}
                      className="col-span-4 px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <input
                      type="number"
                      step={1}
                      value={c.feedFlowMolS}
                      title="Molar flow mol/s"
                      onChange={(e) => {
                        const next = [...fugInput.components];
                        next[idx] = { ...c, feedFlowMolS: Number(e.target.value) };
                        setFugInput({ ...fugInput, components: next });
                      }}
                      className="col-span-3 px-2 py-1.5 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <input
                      type="number"
                      step={0.05}
                      value={c.alpha}
                      title="Relative volatility alpha"
                      onChange={(e) => {
                        const next = [...fugInput.components];
                        next[idx] = { ...c, alpha: Number(e.target.value) };
                        setFugInput({ ...fugInput, components: next });
                      }}
                      className="col-span-3 px-2 py-1.5 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <span className="col-span-2 text-[11px] font-mono text-center text-slate-500">
                      {c.isLightKey ? 'LK' : c.isHeavyKey ? 'HK' : 'NK'}
                    </span>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold mb-1">LK Recovery in D</label>
                  <input
                    type="number"
                    step={0.01}
                    value={fugInput.lkRecoveryInDistillate}
                    onChange={(e) => setFugInput({ ...fugInput, lkRecoveryInDistillate: Number(e.target.value) })}
                    className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">R / R_min Multiplier</label>
                  <input
                    type="number"
                    step={0.05}
                    value={fugInput.refluxMultiplier}
                    onChange={(e) => setFugInput({ ...fugInput, refluxMultiplier: Number(e.target.value) })}
                    className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>
            </div>
          )}

          {subType === 'absorption' && (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Gas Flow G (mol/s)</label>
                  <input
                    type="number"
                    step={0.5}
                    value={absInput.gasFlowMolS}
                    onChange={(e) => setAbsInput({ ...absInput, gasFlowMolS: Number(e.target.value) })}
                    className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Liquid Flow L (mol/s)</label>
                  <input
                    type="number"
                    step={0.5}
                    value={absInput.liquidFlowMolS}
                    onChange={(e) => setAbsInput({ ...absInput, liquidFlowMolS: Number(e.target.value) })}
                    className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Inlet Gas y_in</label>
                  <input
                    type="number"
                    step={0.005}
                    value={absInput.yInlet}
                    onChange={(e) => setAbsInput({ ...absInput, yInlet: Number(e.target.value) })}
                    className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Equilibrium Slope m</label>
                  <input
                    type="number"
                    step={0.1}
                    value={absInput.equilibriumSlopeM}
                    onChange={(e) => setAbsInput({ ...absInput, equilibriumSlopeM: Number(e.target.value) })}
                    className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Target Recovery (0–1)</label>
                  <input
                    type="number"
                    step={0.02}
                    value={absInput.targetRecoveryFraction}
                    onChange={(e) => setAbsInput({ ...absInput, targetRecoveryFraction: Number(e.target.value) })}
                    className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Overall H_OG (m)</label>
                  <input
                    type="number"
                    step={0.1}
                    value={absInput.hogM}
                    onChange={(e) => setAbsInput({ ...absInput, hogM: Number(e.target.value) })}
                    className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>
            </div>
          )}

          {subType === 'extraction' && (
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Feed Flow (kg/s)</label>
                <input
                  type="number"
                  step={0.2}
                  value={extInput.feedFlowKgS}
                  onChange={(e) => setExtInput({ ...extInput, feedFlowKgS: Number(e.target.value) })}
                  className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Solvent Flow (kg/s)</label>
                <input
                  type="number"
                  step={0.2}
                  value={extInput.solventFlowKgS}
                  onChange={(e) => setExtInput({ ...extInput, solventFlowKgS: Number(e.target.value) })}
                  className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Feed Solute x_F</label>
                <input
                  type="number"
                  step={0.01}
                  value={extInput.xSoluteFeed}
                  onChange={(e) => setExtInput({ ...extInput, xSoluteFeed: Number(e.target.value) })}
                  className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Target Raffinate x_R</label>
                <input
                  type="number"
                  step={0.005}
                  value={extInput.targetRaffinateSolute}
                  onChange={(e) => setExtInput({ ...extInput, targetRaffinateSolute: Number(e.target.value) })}
                  className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div className="col-span-2">
                <label className="block font-semibold mb-1">Distribution Coefficient K_D</label>
                <input
                  type="number"
                  step={0.1}
                  value={extInput.distributionCoeffKD}
                  onChange={(e) => setExtInput({ ...extInput, distributionCoeffKD: Number(e.target.value) })}
                  className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>
          )}

          {subType === 'adsorption' && (
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Feed Flow (m³/s)</label>
                <input
                  type="number"
                  step={0.002}
                  value={adsInput.flowRateM3S}
                  onChange={(e) => setAdsInput({ ...adsInput, flowRateM3S: Number(e.target.value) })}
                  className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Inlet Conc C0 (kg/m³)</label>
                <input
                  type="number"
                  step={0.1}
                  value={adsInput.inletConcKgM3}
                  onChange={(e) => setAdsInput({ ...adsInput, inletConcKgM3: Number(e.target.value) })}
                  className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Bed Diameter (m)</label>
                <input
                  type="number"
                  step={0.05}
                  value={adsInput.bedDiameterM}
                  onChange={(e) => setAdsInput({ ...adsInput, bedDiameterM: Number(e.target.value) })}
                  className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Bed Length (m)</label>
                <input
                  type="number"
                  step={0.1}
                  value={adsInput.bedLengthM}
                  onChange={(e) => setAdsInput({ ...adsInput, bedLengthM: Number(e.target.value) })}
                  className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Langmuir q_max (kg/kg)</label>
                <input
                  type="number"
                  step={0.02}
                  value={adsInput.langmuirQMaxKgKg}
                  onChange={(e) => setAdsInput({ ...adsInput, langmuirQMaxKgKg: Number(e.target.value) })}
                  className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Breakthrough C/C0</label>
                <input
                  type="number"
                  step={0.01}
                  value={adsInput.breakthroughRatio}
                  onChange={(e) => setAdsInput({ ...adsInput, breakthroughRatio: Number(e.target.value) })}
                  className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>
          )}

          {apiError && (
            <p className="text-xs text-rose-700 dark:text-rose-400 font-medium">{apiError}</p>
          )}

          <button
            type="button"
            onClick={handleRun}
            disabled={loading}
            className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-600 rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            {loading ? 'Solving Separation Equations...' : 'Run Separation Calculation'}
          </button>
        </div>

        {/* STEP 05, 06, 07: Results & Visualization */}
        <div className="lg:col-span-7 space-y-6">
          {subType === 'binary_distillation' && !binResult && (
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center bg-white dark:bg-slate-900">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Ready to solve Binary Distillation Column
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                Click &ldquo;Run Separation Calculation&rdquo; to execute the McCabe-Thiele stage solver, Fair flooding check, and condenser/reboiler duty balance on the backend engine.
              </p>
            </div>
          )}

          {subType === 'binary_distillation' && binResult && (
            <>
              {binResult.status !== 'failed' && (
                <>
                  {/* Key KPI strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { label: 'Theoretical Stages', val: binResult.outputs.nTheoreticalMcCabeThiele.toFixed(1), unit: 'stages' },
                      { label: 'Actual Stages', val: String(binResult.outputs.nActualStages), unit: `feed #${binResult.outputs.feedStageActual}` },
                      { label: 'Column Diameter', val: binResult.outputs.columnDiameterM.toFixed(2), unit: `m (${binResult.outputs.floodingPercent.toFixed(0)}% flood)` },
                      { label: 'Reboiler Duty', val: (binResult.outputs.reboilerDutyW / 1000).toFixed(1), unit: 'kW' },
                    ].map((kpi) => (
                      <div key={kpi.label} className="border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 bg-white dark:bg-slate-900">
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{kpi.label}</p>
                        <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                          {kpi.val}
                        </p>
                        <p className="text-[11px] font-mono text-cyan-700 dark:text-cyan-400">{kpi.unit}</p>
                      </div>
                    ))}
                  </div>

                  {/* McCabe-Thiele Diagram */}
                  {binResult.series && (
                    <ScientificPlot
                      title="McCabe-Thiele x-y Equilibrium & Stage Construction"
                      xLabel="Liquid Mole Fraction (x_LK)"
                      yLabel="Vapor Mole Fraction (y_LK)"
                      xDomain={[0, 1]}
                      yDomain={[0, 1]}
                      series={[
                        {
                          id: 'diag',
                          label: 'y = x Diagonal',
                          color: '#94a3b8',
                          dashed: true,
                          points: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
                        },
                        {
                          id: 'eq',
                          label: 'VLE Equilibrium Curve',
                          color: '#0891b2',
                          points: binResult.series.equilibriumCurve.map((p) => ({ x: p.x, y: p.y })),
                        },
                        {
                          id: 'rect',
                          label: 'Rectifying Line',
                          color: '#0f172a',
                          points: binResult.series.rectifyingLine,
                        },
                        {
                          id: 'strip',
                          label: 'Stripping Line',
                          color: '#334155',
                          points: binResult.series.strippingLine,
                        },
                        {
                          id: 'qline',
                          label: 'q-Line',
                          color: '#d97706',
                          dashed: true,
                          points: binResult.series.qLine,
                        },
                        {
                          id: 'steps',
                          label: 'Theoretical Stages',
                          color: '#dc2626',
                          points: binResult.series.staircaseSteps,
                        },
                      ]}
                    />
                  )}

                  {/* Temperature Profile */}
                  {binResult.series && (
                    <ScientificPlot
                      title="Column Stage Temperature Profile"
                      xLabel="Theoretical Stage Number (from Top)"
                      yLabel="Stage Bubble Temperature (°C)"
                      aspectHeight={260}
                      series={[
                        {
                          id: 'tprof',
                          label: 'Stage Temperature (°C)',
                          color: '#0891b2',
                          markers: true,
                          points: binResult.series.stageProfile.map((s) => ({ x: s.stage, y: s.tempC })),
                        },
                      ]}
                    />
                  )}
                </>
              )}

              <EnvelopeDiagnosticsPanel
                envelope={binResult as unknown as CalculationEnvelope<Record<string, unknown>, unknown>}
                title={`Binary Distillation: ${binInput.lightComponentId} / ${binInput.heavyComponentId}`}
                projectTitle={activeProject.name}
                metrics={
                  binResult.status !== 'failed'
                    ? [
                        { label: 'Distillate Flow (D)', value: binResult.outputs.distillateFlowMolS.toFixed(3), unit: 'mol/s' },
                        { label: 'Bottoms Flow (B)', value: binResult.outputs.bottomsFlowMolS.toFixed(3), unit: 'mol/s' },
                        { label: 'Minimum Reflux (R_min)', value: binResult.outputs.rMin.toFixed(3), unit: '-' },
                        { label: 'Theoretical Stages (McCabe-Thiele)', value: binResult.outputs.nTheoreticalMcCabeThiele.toFixed(2), unit: 'stages' },
                        { label: 'Column Diameter', value: binResult.outputs.columnDiameterM.toFixed(3), unit: 'm' },
                        { label: 'Condenser Duty', value: (binResult.outputs.condenserDutyW / 1000).toFixed(2), unit: 'kW' },
                        { label: 'Reboiler Duty', value: (binResult.outputs.reboilerDutyW / 1000).toFixed(2), unit: 'kW' },
                      ]
                    : []
                }
                savedFlag={savedFlag}
                onSaveToProject={() => {
                  recordCalculation(
                    'separation',
                    `Distillation: ${binInput.lightComponentId}/${binInput.heavyComponentId}`,
                    `${binResult.outputs.nActualStages} actual stages, D=${binResult.outputs.columnDiameterM.toFixed(2)} m`,
                    binResult as unknown as CalculationEnvelope<Record<string, unknown>, unknown>,
                    'T-101'
                  );
                  setSavedFlag(true);
                }}
              />
            </>
          )}

          {subType === 'multicomponent_fug' && fugResult && (
            <div className="space-y-4">
              {fugResult.status !== 'failed' && (
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-slate-900">
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center text-xs font-semibold">
                    <span>Fenske-Underwood-Gilliland Component Split</span>
                    <span className="font-mono text-cyan-700 dark:text-cyan-400">
                      N_act = {fugResult.outputs.nActualStages} stages · Feed @ #{fugResult.outputs.feedStageKirkbride}
                    </span>
                  </div>
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <tr>
                        <th className="py-2 px-4">Component</th>
                        <th className="py-2 px-4 text-right">Alpha</th>
                        <th className="py-2 px-4 text-right">Feed (mol/s)</th>
                        <th className="py-2 px-4 text-right">Distillate x_D</th>
                        <th className="py-2 px-4 text-right">Bottoms x_B</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                      {fugResult.outputs.componentDistribution.map((c) => (
                        <tr key={c.name}>
                          <td className="py-2 px-4 font-sans font-medium">{c.name}</td>
                          <td className="py-2 px-4 text-right">{c.alpha.toFixed(2)}</td>
                          <td className="py-2 px-4 text-right">{c.feedMolS.toFixed(2)}</td>
                          <td className="py-2 px-4 text-right">{c.xD.toFixed(4)}</td>
                          <td className="py-2 px-4 text-right">{c.xB.toFixed(4)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <EnvelopeDiagnosticsPanel
                envelope={fugResult as unknown as CalculationEnvelope<Record<string, unknown>, unknown>}
                title="Multicomponent FUG Column"
                projectTitle={activeProject.name}
                metrics={[]}
                savedFlag={savedFlag}
                onSaveToProject={() => {
                  recordCalculation(
                    'separation',
                    'Multicomponent FUG Column',
                    `${fugResult.outputs.nActualStages} stages, R=${fugResult.outputs.rOperating.toFixed(2)}`,
                    fugResult as unknown as CalculationEnvelope<Record<string, unknown>, unknown>,
                    'T-102'
                  );
                  setSavedFlag(true);
                }}
              />
            </div>
          )}

          {subType === 'absorption' && absResult && (
            <div className="space-y-4">
              {absResult.status !== 'failed' && (
                <ScientificPlot
                  title="Gas Absorption Equilibrium & Operating Line"
                  xLabel="Liquid Solute Mole Fraction (x)"
                  yLabel="Gas Solute Mole Fraction (y)"
                  series={[
                    {
                      id: 'abs-eq',
                      label: 'Equilibrium Line (y* = m·x)',
                      color: '#0891b2',
                      points: absResult.outputs.equilibriumLinePoints,
                    },
                    {
                      id: 'abs-op',
                      label: 'Operating Line',
                      color: '#0f172a',
                      markers: true,
                      points: absResult.outputs.operatingLinePoints,
                    },
                  ]}
                />
              )}
              <EnvelopeDiagnosticsPanel
                envelope={absResult as unknown as CalculationEnvelope<Record<string, unknown>, unknown>}
                title="Packed Absorption Column"
                projectTitle={activeProject.name}
                metrics={
                  absResult.status !== 'failed'
                    ? [
                        { label: 'Packed Height (Z)', value: absResult.outputs.packedHeightM.toFixed(2), unit: 'm' },
                        { label: 'Transfer Units (N_OG)', value: absResult.outputs.nTransferUnitsOG.toFixed(2), unit: 'units' },
                        { label: 'Absorption Factor (A)', value: absResult.outputs.absorptionFactorA.toFixed(3), unit: '-' },
                      ]
                    : []
                }
                savedFlag={savedFlag}
                onSaveToProject={() => {
                  recordCalculation(
                    'separation',
                    'Packed Gas Absorber',
                    `Height ${absResult.outputs.packedHeightM.toFixed(2)} m, N_OG=${absResult.outputs.nTransferUnitsOG.toFixed(2)}`,
                    absResult as unknown as CalculationEnvelope<Record<string, unknown>, unknown>,
                    'C-101'
                  );
                  setSavedFlag(true);
                }}
              />
            </div>
          )}

          {subType === 'extraction' && extResult && (
            <div className="space-y-4">
              {extResult.status !== 'failed' && (
                <ScientificPlot
                  title="Liquid-Liquid Extraction Envelope (Solute vs Solvent Coordinates)"
                  xLabel="Solvent Mass Fraction"
                  yLabel="Solute Mass Fraction"
                  series={[
                    {
                      id: 'binodal',
                      label: 'Illustrative Binodal Envelope',
                      color: '#0891b2',
                      points: extResult.outputs.ternaryBinodal.map((p) => ({ x: p.solvent, y: p.solute })),
                    },
                  ]}
                />
              )}
              <EnvelopeDiagnosticsPanel
                envelope={extResult as unknown as CalculationEnvelope<Record<string, unknown>, unknown>}
                title="Liquid-Liquid Extractor"
                projectTitle={activeProject.name}
                metrics={
                  extResult.status !== 'failed'
                    ? [
                        { label: 'Theoretical Stages', value: extResult.outputs.nTheoreticalStages.toFixed(2), unit: 'stages' },
                        { label: 'Solute Recovery', value: extResult.outputs.recoveryPercent.toFixed(1), unit: '%' },
                      ]
                    : []
                }
                savedFlag={savedFlag}
                onSaveToProject={() => {
                  recordCalculation(
                    'separation',
                    'Liquid-Liquid Extractor',
                    `${extResult.outputs.nTheoreticalStages.toFixed(1)} stages, ${extResult.outputs.recoveryPercent.toFixed(1)}% recovery`,
                    extResult as unknown as CalculationEnvelope<Record<string, unknown>, unknown>,
                    'X-101'
                  );
                  setSavedFlag(true);
                }}
              />
            </div>
          )}

          {subType === 'adsorption' && adsResult && (
            <div className="space-y-4">
              {adsResult.status !== 'failed' && (
                <ScientificPlot
                  title="Fixed-Bed Adsorption Breakthrough Curve (Thomas Model)"
                  xLabel="Elapsed Time (min)"
                  yLabel="Dimensionless Outlet Concentration (C / C0)"
                  yDomain={[0, 1]}
                  series={[
                    {
                      id: 'bt',
                      label: 'C / C0 Breakthrough Curve',
                      color: '#0891b2',
                      points: adsResult.outputs.breakthroughCurve.map((p) => ({ x: p.timeMin, y: p.cOverC0 })),
                    },
                  ]}
                />
              )}
              <EnvelopeDiagnosticsPanel
                envelope={adsResult as unknown as CalculationEnvelope<Record<string, unknown>, unknown>}
                title="Fixed-Bed Adsorber"
                projectTitle={activeProject.name}
                metrics={
                  adsResult.status !== 'failed'
                    ? [
                        { label: 'Breakthrough Time', value: (adsResult.outputs.breakthroughTimeS / 60).toFixed(1), unit: 'min' },
                        { label: 'Bed Utilization', value: adsResult.outputs.bedUtilizationPercent.toFixed(1), unit: '%' },
                      ]
                    : []
                }
                savedFlag={savedFlag}
                onSaveToProject={() => {
                  recordCalculation(
                    'separation',
                    'Fixed-Bed Adsorber',
                    `Breakthrough ${(adsResult.outputs.breakthroughTimeS / 60).toFixed(1)} min`,
                    adsResult as unknown as CalculationEnvelope<Record<string, unknown>, unknown>,
                    'A-101'
                  );
                  setSavedFlag(true);
                }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
