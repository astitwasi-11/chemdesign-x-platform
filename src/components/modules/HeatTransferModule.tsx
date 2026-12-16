import React, { useState } from 'react';
import { Loader2, Play } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { ExchangerType, FlowArrangement, HeatExchangerOutputs } from '../../engine/heatTransfer';
import { CalculationEnvelope } from '../../engine/types';
import {
  EnvelopeDiagnosticsPanel,
  ModuleWorkflowHeader,
  ScientificPlot,
  UnitNumberInput,
} from '../EngineeringUI';

export const HeatTransferModule: React.FC = () => {
  const { activeProject, runCalculationApi, recordCalculation } = useWorkspace();
  const [activeStep, setActiveStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState('');
  const [savedFlag, setSavedFlag] = useState(false);

  const [tempUnit, setTempUnit] = useState('C');
  const [flowUnit, setFlowUnit] = useState('kg/s');
  const [lenUnit, setLenUnit] = useState('m');

  const [input, setInput] = useState({
    exchangerType: 'shell_and_tube' as ExchangerType,
    temaDesignation: 'AES',
    arrangement: '1_2_shell_tube' as FlowArrangement,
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
    hotSideLocation: 'shell' as 'shell' | 'tube',
  });

  const [result, setResult] = useState<CalculationEnvelope<HeatExchangerOutputs> | null>(null);

  const handleRun = async () => {
    setLoading(true);
    setApiError('');
    setSavedFlag(false);
    setActiveStep(4);
    try {
      const res = await runCalculationApi<HeatExchangerOutputs>('heat-exchanger', input);
      setResult(res);
      setActiveStep(5);
    } catch (e) {
      setApiError(e instanceof Error ? e.message : 'Heat exchanger calculation failed.');
    } finally {
      setLoading(false);
    }
  };

  const types: Array<{ id: ExchangerType; label: string; tema: string }> = [
    { id: 'shell_and_tube', label: 'Shell-and-Tube', tema: 'TEMA AES / BEM' },
    { id: 'double_pipe', label: 'Double-Pipe', tema: 'Hairpin Countercurrent' },
    { id: 'plate', label: 'Plate Heat Exchanger', tema: 'Gasketed Chevron' },
    { id: 'condenser', label: 'Overhead Condenser', tema: 'TEMA E / J Shell' },
    { id: 'reboiler', label: 'Kettle Reboiler', tema: 'TEMA AKT' },
  ];

  return (
    <div className="space-y-6">
      <ModuleWorkflowHeader
        moduleCode="Module 02 · Heat Transfer Equipment Design"
        title="Thermal Exchanger Rating & Preliminary Sizing"
        subtitle="LMTD with Bowman-Mueller-Nagle Ft factor, Dittus-Boelter tube-side & Kern shell-side heat transfer coefficients."
        activeStep={activeStep}
        onSelectStep={setActiveStep}
      />

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {types.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setInput({ ...input, exchangerType: t.id });
              setActiveStep(2);
            }}
            className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
              input.exchangerType === t.id
                ? 'border-cyan-700 bg-cyan-50/60 dark:bg-cyan-950/30 dark:border-cyan-500'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
            }`}
          >
            <p className="text-xs font-semibold text-slate-900 dark:text-white">{t.label}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{t.tema}</p>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 border border-slate-200 dark:border-slate-800 rounded-xl p-5 bg-white dark:bg-slate-900 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Flow Arrangement</label>
              <select
                value={input.arrangement}
                onChange={(e) => setInput({ ...input, arrangement: e.target.value as FlowArrangement })}
                className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="1_2_shell_tube">1-2 Shell & Tube</option>
                <option value="2_4_shell_tube">2-4 Shell & Tube</option>
                <option value="countercurrent">Pure Countercurrent</option>
                <option value="cocurrent">Cocurrent</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Hot Side Placement</label>
              <select
                value={input.hotSideLocation}
                onChange={(e) => setInput({ ...input, hotSideLocation: e.target.value as 'shell' | 'tube' })}
                className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="shell">Hot Fluid in Shell</option>
                <option value="tube">Hot Fluid in Tubes</option>
              </select>
            </div>
          </div>

          <UnitNumberInput
            label="Hot Stream Mass Flow"
            symbol="m_h"
            description="Process hot stream mass rate"
            quantity="mass_flow"
            siValue={input.hotMassFlowKgS}
            unitKey={flowUnit}
            onUnitChange={setFlowUnit}
            onSiValueChange={(v) => setInput({ ...input, hotMassFlowKgS: v })}
            minSI={0.01}
          />

          <div className="grid grid-cols-2 gap-3">
            <UnitNumberInput
              label="Hot Inlet Temp"
              symbol="T_h,in"
              description="Hot side inlet"
              quantity="temperature_abs"
              siValue={input.hotTinK}
              unitKey={tempUnit}
              onUnitChange={setTempUnit}
              onSiValueChange={(v) => setInput({ ...input, hotTinK: v })}
            />
            <UnitNumberInput
              label="Hot Outlet Temp"
              symbol="T_h,out"
              description="Hot side target"
              quantity="temperature_abs"
              siValue={input.hotToutK}
              unitKey={tempUnit}
              onUnitChange={setTempUnit}
              onSiValueChange={(v) => setInput({ ...input, hotToutK: v })}
            />
          </div>

          <UnitNumberInput
            label="Cold Stream Mass Flow"
            symbol="m_c"
            description="Cooling/heating utility stream"
            quantity="mass_flow"
            siValue={input.coldMassFlowKgS}
            unitKey={flowUnit}
            onUnitChange={setFlowUnit}
            onSiValueChange={(v) => setInput({ ...input, coldMassFlowKgS: v })}
            minSI={0.01}
          />

          <div className="grid grid-cols-2 gap-3">
            <UnitNumberInput
              label="Cold Inlet Temp"
              symbol="T_c,in"
              description="Cold side inlet"
              quantity="temperature_abs"
              siValue={input.coldTinK}
              unitKey={tempUnit}
              onUnitChange={setTempUnit}
              onSiValueChange={(v) => setInput({ ...input, coldTinK: v })}
            />
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={input.solveColdTout}
                  onChange={(e) => setInput({ ...input, solveColdTout: e.target.checked })}
                />
                Solve Cold T_out from Q
              </label>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">Tube Count</label>
              <input
                type="number"
                step={4}
                value={input.tubeCount}
                onChange={(e) => setInput({ ...input, tubeCount: Number(e.target.value) })}
                className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Tube Passes</label>
              <input
                type="number"
                min={1}
                max={8}
                value={input.tubePasses}
                onChange={(e) => setInput({ ...input, tubePasses: Number(e.target.value) })}
                className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Shell ID (m)</label>
              <input
                type="number"
                step={0.05}
                value={input.shellDiameterM}
                onChange={(e) => setInput({ ...input, shellDiameterM: Number(e.target.value) })}
                className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          <UnitNumberInput
            label="Tube Length"
            symbol="L"
            description="Effective tube bundle length"
            quantity="length"
            siValue={input.tubeLengthM}
            unitKey={lenUnit}
            onUnitChange={setLenUnit}
            onSiValueChange={(v) => setInput({ ...input, tubeLengthM: v })}
            minSI={0.5}
          />

          {apiError && <p className="text-xs text-rose-700 dark:text-rose-400">{apiError}</p>}

          <button
            type="button"
            onClick={handleRun}
            disabled={loading}
            className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-600 rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            {loading ? 'Solving Thermal Network...' : 'Run Heat Exchanger Rating'}
          </button>
        </div>

        <div className="lg:col-span-7 space-y-6">
          {!result ? (
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center bg-white dark:bg-slate-900">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Configure thermal duty & bundle geometry to run rating
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Calculates LMTD, Ft correction factor, Reynolds/Nusselt/Prandtl numbers, overall U_dirty, required area, overdesign margin, and shell/tube pressure drops.
              </p>
            </div>
          ) : (
            <>
              {result.status !== 'failed' && (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { label: 'Heat Duty (Q)', val: (result.outputs.heatDutyW / 1000).toFixed(1), unit: 'kW' },
                      { label: 'Overall U_dirty', val: result.outputs.uDirtyWPerM2K.toFixed(1), unit: 'W/(m²·K)' },
                      { label: 'Required Area', val: result.outputs.requiredAreaM2.toFixed(1), unit: `m² (${result.outputs.overdesignPercent.toFixed(1)}% margin)` },
                      { label: 'Effective ΔT (Ft·LMTD)', val: result.outputs.effectiveDeltaTMTD_K.toFixed(1), unit: `K (Ft=${result.outputs.ftCorrectionFactor.toFixed(3)})` },
                    ].map((k) => (
                      <div key={k.label} className="border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 bg-white dark:bg-slate-900">
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{k.label}</p>
                        <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">{k.val}</p>
                        <p className="text-[11px] font-mono text-cyan-700 dark:text-cyan-400">{k.unit}</p>
                      </div>
                    ))}
                  </div>

                  {/* Temperature Profile */}
                  <ScientificPlot
                    title="Exchanger Temperature Profile (Hot vs Cold Stream)"
                    xLabel="Normalized Exchanger Length (z / L)"
                    yLabel="Stream Temperature (°C)"
                    series={[
                      {
                        id: 'hot',
                        label: 'Hot Stream (°C)',
                        color: '#dc2626',
                        points: result.outputs.temperatureProfile.map((p) => ({
                          x: p.normalizedLength,
                          y: p.hotTempC,
                        })),
                      },
                      {
                        id: 'cold',
                        label: 'Cold Stream (°C)',
                        color: '#0891b2',
                        points: result.outputs.temperatureProfile.map((p) => ({
                          x: p.normalizedLength,
                          y: p.coldTempC,
                        })),
                      },
                    ]}
                  />
                </>
              )}

              <EnvelopeDiagnosticsPanel
                envelope={result as unknown as CalculationEnvelope<Record<string, unknown>, unknown>}
                title={`Heat Exchanger (${input.exchangerType})`}
                projectTitle={activeProject.name}
                metrics={
                  result.status !== 'failed'
                    ? [
                        { label: 'Heat Duty', value: (result.outputs.heatDutyW / 1000).toFixed(2), unit: 'kW' },
                        { label: 'LMTD', value: result.outputs.lmtdK.toFixed(2), unit: 'K' },
                        { label: 'Ft Correction Factor', value: result.outputs.ftCorrectionFactor.toFixed(3), unit: '-' },
                        { label: 'Tube-side h_i', value: result.outputs.hTubeWPerM2K.toFixed(1), unit: 'W/(m²·K)' },
                        { label: 'Shell-side h_o', value: result.outputs.hShellWPerM2K.toFixed(1), unit: 'W/(m²·K)' },
                        { label: 'Overall U_dirty', value: result.outputs.uDirtyWPerM2K.toFixed(1), unit: 'W/(m²·K)' },
                        { label: 'Tube Pressure Drop', value: (result.outputs.tubePressureDropPa / 1000).toFixed(2), unit: 'kPa' },
                        { label: 'Shell Pressure Drop', value: (result.outputs.shellPressureDropPa / 1000).toFixed(2), unit: 'kPa' },
                      ]
                    : []
                }
                savedFlag={savedFlag}
                onSaveToProject={() => {
                  recordCalculation(
                    'heat_transfer',
                    `Exchanger ${input.temaDesignation || input.exchangerType}`,
                    `Q=${(result.outputs.heatDutyW / 1000).toFixed(1)} kW, A_req=${result.outputs.requiredAreaM2.toFixed(1)} m²`,
                    result as unknown as CalculationEnvelope<Record<string, unknown>, unknown>,
                    'E-101'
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
