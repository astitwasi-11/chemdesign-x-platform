import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  CheckCircle2,
  Download,
  FileText,
  HelpCircle,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { PhysicalQuantity, convertUnit, getUnitsForQuantity } from '../engine/units';
import { CalculationEnvelope } from '../engine/types';
import { ENGINEERING_REFERENCES } from '../engine/references';

// ============================================================================
// 1. UNIT-AWARE NUMERIC INPUT FIELD
// ============================================================================

interface UnitNumberInputProps {
  label: string;
  symbol?: string;
  description: string;
  quantity: PhysicalQuantity;
  /** Current value in SI base units */
  siValue: number;
  /** Currently selected display unit key */
  unitKey: string;
  onUnitChange: (newUnit: string) => void;
  onSiValueChange: (newSiVal: number) => void;
  rangeHint?: string;
  minSI?: number;
  maxSI?: number;
  step?: number;
  helpText?: string;
}

export const UnitNumberInput: React.FC<UnitNumberInputProps> = ({
  label,
  symbol,
  description,
  quantity,
  siValue,
  unitKey,
  onUnitChange,
  onSiValueChange,
  rangeHint,
  minSI,
  maxSI,
  step = 0.01,
  helpText,
}) => {
  const units = useMemo(() => getUnitsForQuantity(quantity), [quantity]);
  const [showHelp, setShowHelp] = useState(false);

  const displayVal = useMemo(() => {
    try {
      const siBase = units[0]?.key ? convertUnit(siValue, units[0].key, units[0].key) : siValue;
      void siBase;
      // Convert from canonical SI key directly via UNIT_REGISTRY:
      // Determine SI base key for this quantity
      const siKeyMap: Record<PhysicalQuantity, string> = {
        length: 'm',
        area: 'm2',
        volume: 'm3',
        mass: 'kg',
        time: 's',
        temperature_abs: 'K',
        temperature_diff: 'dK',
        pressure: 'Pa',
        mass_flow: 'kg/s',
        volumetric_flow: 'm3/s',
        molar_flow: 'mol/s',
        density: 'kg/m3',
        viscosity: 'Pa.s',
        thermal_conductivity: 'W/(m.K)',
        heat_capacity_mass: 'J/(kg.K)',
        heat_capacity_molar: 'J/(mol.K)',
        energy: 'J',
        molar_energy: 'J/mol',
        power: 'W',
        concentration: 'mol/m3',
        heat_transfer_coeff: 'W/(m2.K)',
        velocity: 'm/s',
        fouling_resistance: 'm2.K/W',
      };
      const converted = convertUnit(siValue, siKeyMap[quantity], unitKey);
      return Number(converted.toPrecision(6));
    } catch {
      return siValue;
    }
  }, [siValue, unitKey, quantity, units]);

  const outOfRange =
    (minSI !== undefined && siValue < minSI) || (maxSI !== undefined && siValue > maxSI);

  const handleRawChange = (raw: string) => {
    const num = parseFloat(raw);
    if (!Number.isFinite(num)) return;
    const siKeyMap: Record<PhysicalQuantity, string> = {
      length: 'm',
      area: 'm2',
      volume: 'm3',
      mass: 'kg',
      time: 's',
      temperature_abs: 'K',
      temperature_diff: 'dK',
      pressure: 'Pa',
      mass_flow: 'kg/s',
      volumetric_flow: 'm3/s',
      molar_flow: 'mol/s',
      density: 'kg/m3',
      viscosity: 'Pa.s',
      thermal_conductivity: 'W/(m.K)',
      heat_capacity_mass: 'J/(kg.K)',
      heat_capacity_molar: 'J/(mol.K)',
      energy: 'J',
      molar_energy: 'J/mol',
      power: 'W',
      concentration: 'mol/m3',
      heat_transfer_coeff: 'W/(m2.K)',
      velocity: 'm/s',
      fouling_resistance: 'm2.K/W',
    };
    try {
      const nextSi = convertUnit(num, unitKey, siKeyMap[quantity]);
      onSiValueChange(nextSi);
    } catch {
      // ignore invalid intermediate entry like negative K
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
          <span>{label}</span>
          {symbol && (
            <span className="font-mono text-[11px] font-medium text-cyan-700 dark:text-cyan-400">
              ({symbol})
            </span>
          )}
        </label>
        {helpText && (
          <button
            type="button"
            onClick={() => setShowHelp((s) => !s)}
            className="text-slate-400 hover:text-cyan-700 dark:hover:text-cyan-400 p-0.5 rounded focus-visible:outline-2 focus-visible:outline-cyan-600"
            aria-label={`Help for ${label}`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="flex items-stretch rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden focus-within:border-cyan-600 dark:focus-within:border-cyan-500">
        <input
          type="number"
          step={step}
          value={displayVal}
          onChange={(e) => handleRawChange(e.target.value)}
          className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-transparent text-slate-900 dark:text-slate-100 focus:outline-none"
          aria-label={label}
        />
        <select
          value={unitKey}
          onChange={(e) => onUnitChange(e.target.value)}
          aria-label={`${label} unit`}
          className="px-2.5 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-l border-slate-200 dark:border-slate-700 focus:outline-none cursor-pointer"
        >
          {units.map((u) => (
            <option key={u.key} value={u.key}>
              {u.def.symbol}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
        <span className="truncate">{description}</span>
        {rangeHint && <span className="font-mono shrink-0 ml-2">{rangeHint}</span>}
      </div>

      {outOfRange && (
        <p className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">
          Value is outside recommended range ({rangeHint}).
        </p>
      )}
      {showHelp && helpText && (
        <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5">
          {helpText}
        </p>
      )}
    </div>
  );
};

// ============================================================================
// 2. WORKFLOW STEPPER HEADER (STEPS 01 TO 07)
// ============================================================================

export const ModuleWorkflowHeader: React.FC<{
  moduleCode: string;
  title: string;
  subtitle: string;
  activeStep: number; // 1..7
  onSelectStep?: (step: number) => void;
}> = ({ moduleCode, title, subtitle, activeStep, onSelectStep }) => {
  const steps = [
    '01. Equipment',
    '02. Inputs',
    '03. Method',
    '04. Solve',
    '05. Results',
    '06. Plots',
    '07. Report',
  ];

  return (
    <div className="border-b border-slate-200 dark:border-slate-800 pb-5 mb-6">
      <div className="flex flex-wrap items-baseline justify-between gap-4 mb-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-cyan-700 dark:text-cyan-400 mb-1">
            {moduleCode}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            {title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{subtitle}</p>
        </div>
      </div>

      <nav aria-label="Module Workflow Steps" className="flex flex-wrap gap-1.5">
        {steps.map((label, idx) => {
          const stepNum = idx + 1;
          const isActive = stepNum === activeStep;
          const isDone = stepNum < activeStep;
          return (
            <button
              key={label}
              type="button"
              onClick={() => onSelectStep?.(stepNum)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-cyan-700 text-white dark:bg-cyan-600'
                  : isDone
                  ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900'
              }`}
            >
              {label}
            </button>
          );
        })}
      </nav>
    </div>
  );
};

// ============================================================================
// 3. SCIENTIFIC INTERACTIVE SVG PLOTTER
// ============================================================================

export interface PlotSeries {
  id: string;
  label: string;
  color: string;
  dashed?: boolean;
  points: Array<{ x: number; y: number }>;
  markers?: boolean;
}

export const ScientificPlot: React.FC<{
  title: string;
  xLabel: string;
  yLabel: string;
  series: PlotSeries[];
  xDomain?: [number, number];
  yDomain?: [number, number];
  aspectHeight?: number;
}> = ({ title, xLabel, yLabel, series, xDomain, yDomain, aspectHeight = 360 }) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoverPt, setHoverPt] = useState<{
    x: number;
    y: number;
    px: number;
    py: number;
    seriesLabel: string;
  } | null>(null);
  const [zoomFactor, setZoomFactor] = useState(1);

  const width = 680;
  const height = aspectHeight;
  const pad = { top: 24, right: 24, bottom: 48, left: 64 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const allPts = series.flatMap((s) => s.points);
  const rawXMin = xDomain ? xDomain[0] : Math.min(...allPts.map((p) => p.x), 0);
  const rawXMax = xDomain ? xDomain[1] : Math.max(...allPts.map((p) => p.x), 1);
  const rawYMin = yDomain ? yDomain[0] : Math.min(...allPts.map((p) => p.y), 0);
  const rawYMax = yDomain ? yDomain[1] : Math.max(...allPts.map((p) => p.y), 1);

  const xSpan = Math.max(rawXMax - rawXMin, 1e-9) / zoomFactor;
  const ySpan = Math.max(rawYMax - rawYMin, 1e-9) / zoomFactor;
  const xMin = rawXMin;
  const xMax = rawXMin + xSpan;
  const yMin = rawYMin;
  const yMax = rawYMin + ySpan;

  const toPx = (x: number) => pad.left + ((x - xMin) / Math.max(xMax - xMin, 1e-9)) * plotW;
  const toPy = (y: number) => pad.top + plotH - ((y - yMin) / Math.max(yMax - yMin, 1e-9)) * plotH;

  const ticks = 5;
  const xTicks = Array.from({ length: ticks + 1 }, (_, i) => xMin + ((xMax - xMin) * i) / ticks);
  const yTicks = Array.from({ length: ticks + 1 }, (_, i) => yMin + ((yMax - yMin) * i) / ticks);

  const formatTick = (v: number) => {
    if (Math.abs(v) >= 1000 || (Math.abs(v) > 0 && Math.abs(v) < 0.01)) return v.toExponential(1);
    return Number(v.toPrecision(3)).toString();
  };

  const exportSvg = () => {
    if (!svgRef.current) return;
    const blob = new Blob([svgRef.current.outerHTML], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportCsv = () => {
    const header = series.map((s) => `${s.label} (${xLabel}),${s.label} (${yLabel})`).join(',');
    const maxLen = Math.max(...series.map((s) => s.points.length), 0);
    const rows: string[] = [header];
    for (let i = 0; i < maxLen; i++) {
      rows.push(
        series
          .map((s) => {
            const p = s.points[i];
            return p ? `${p.x},${p.y}` : ',';
          })
          .join(',')
      );
    }
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!svgRef.current || allPts.length === 0) return;
    const rect = svgRef.current.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * width;
    const my = ((e.clientY - rect.top) / rect.height) * height;
    let bestDist = Infinity;
    let best: typeof hoverPt = null;
    for (const s of series) {
      for (const p of s.points) {
        const px = toPx(p.x);
        const py = toPy(p.y);
        const d = Math.hypot(px - mx, py - my);
        if (d < bestDist && d < 35) {
          bestDist = d;
          best = { x: p.x, y: p.y, px, py, seriesLabel: s.label };
        }
      }
    }
    setHoverPt(best);
  };

  return (
    <div className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoomFactor((z) => Math.min(4, z * 1.25))}
            className="px-2 py-1 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Zoom +
          </button>
          <button
            type="button"
            onClick={() => setZoomFactor(1)}
            className="px-2 py-1 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" /> Reset
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="px-2 py-1 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3 h-3" /> CSV
          </button>
          <button
            type="button"
            onClick={exportSvg}
            className="px-2 py-1 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3 h-3" /> SVG
          </button>
        </div>
      </div>

      <div className="relative">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto cursor-crosshair select-none"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverPt(null)}
          role="img"
          aria-label={title}
        >
          <defs>
            <clipPath id={`clip-${title.replace(/[^a-zA-Z0-9]/g, '')}`}>
              <rect x={pad.left} y={pad.top} width={plotW} height={plotH} />
            </clipPath>
          </defs>

          {/* Gridlines */}
          {xTicks.map((t, idx) => (
            <g key={`xg-${idx}`}>
              <line
                x1={toPx(t)}
                y1={pad.top}
                x2={toPx(t)}
                y2={pad.top + plotH}
                className="stroke-slate-200 dark:stroke-slate-800"
                strokeWidth={1}
              />
              <text
                x={toPx(t)}
                y={pad.top + plotH + 16}
                textAnchor="middle"
                className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
              >
                {formatTick(t)}
              </text>
            </g>
          ))}
          {yTicks.map((t, idx) => (
            <g key={`yg-${idx}`}>
              <line
                x1={pad.left}
                y1={toPy(t)}
                x2={pad.left + plotW}
                y2={toPy(t)}
                className="stroke-slate-200 dark:stroke-slate-800"
                strokeWidth={1}
              />
              <text
                x={pad.left - 8}
                y={toPy(t) + 3}
                textAnchor="end"
                className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
              >
                {formatTick(t)}
              </text>
            </g>
          ))}

          {/* Axes border */}
          <rect
            x={pad.left}
            y={pad.top}
            width={plotW}
            height={plotH}
            fill="none"
            className="stroke-slate-400 dark:stroke-slate-600"
            strokeWidth={1.2}
          />

          {/* Series */}
          <g clipPath={`url(#clip-${title.replace(/[^a-zA-Z0-9]/g, '')})`}>
            {series.map((s) => {
              const d = s.points
                .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toPx(p.x).toFixed(2)} ${toPy(p.y).toFixed(2)}`)
                .join(' ');
              return (
                <g key={s.id}>
                  <path
                    d={d}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={2}
                    strokeDasharray={s.dashed ? '6 4' : undefined}
                  />
                  {s.markers &&
                    s.points.map((p, i) => (
                      <circle key={i} cx={toPx(p.x)} cy={toPy(p.y)} r={3} fill={s.color} />
                    ))}
                </g>
              );
            })}
          </g>

          {/* Crosshair Hover */}
          {hoverPt && (
            <g>
              <line
                x1={hoverPt.px}
                y1={pad.top}
                x2={hoverPt.px}
                y2={pad.top + plotH}
                stroke="#64748b"
                strokeDasharray="3 3"
                strokeWidth={1}
              />
              <line
                x1={pad.left}
                y1={hoverPt.py}
                x2={pad.left + plotW}
                y2={hoverPt.py}
                stroke="#64748b"
                strokeDasharray="3 3"
                strokeWidth={1}
              />
              <circle cx={hoverPt.px} cy={hoverPt.py} r={4.5} fill="#0891b2" stroke="#fff" strokeWidth={1.5} />
            </g>
          )}

          {/* Axis Labels */}
          <text
            x={pad.left + plotW / 2}
            y={height - 8}
            textAnchor="middle"
            className="fill-slate-700 dark:fill-slate-300 text-[11px] font-medium"
          >
            {xLabel}
          </text>
          <text
            x={16}
            y={pad.top + plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90 16 ${pad.top + plotH / 2})`}
            className="fill-slate-700 dark:fill-slate-300 text-[11px] font-medium"
          >
            {yLabel}
          </text>
        </svg>

        {hoverPt && (
          <div className="mt-2 px-3 py-1.5 rounded bg-slate-900 text-white dark:bg-slate-800 text-xs font-mono tabular-nums inline-flex items-center gap-3">
            <span>{hoverPt.seriesLabel}</span>
            <span>x = {hoverPt.x.toPrecision(4)}</span>
            <span>y = {hoverPt.y.toPrecision(4)}</span>
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 mt-3 pt-2 border-t border-slate-100 dark:border-slate-800">
        {series.map((s) => (
          <div key={s.id} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
            <span
              className="inline-block w-4 h-0.5"
              style={{
                backgroundColor: s.dashed ? 'transparent' : s.color,
                borderTop: s.dashed ? `2px dashed ${s.color}` : undefined,
              }}
            />
            <span>{s.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// 4. CALCULATION REPORT EXPORTER & ENVELOPE INSPECTOR
// ============================================================================

export function downloadCalculationReportHtml(
  projectTitle: string,
  calcTitle: string,
  envelope: CalculationEnvelope<Record<string, unknown>, unknown>,
  metrics: Array<{ label: string; value: string; unit: string }>
) {
  const refs = envelope.referenceIds
    .map((id) => ENGINEERING_REFERENCES[id])
    .filter(Boolean);

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${calcTitle} — CHEMDESIGN X Report</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; max-width: 920px; margin: 32px auto; padding: 0 20px; line-height: 1.5; }
  h1, h2 { color: #0f172a; border-bottom: 1px solid #cbd5e1; padding-bottom: 6px; }
  table { width: 100%; border-collapse: collapse; margin: 12px 0 24px; font-size: 13px; }
  th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
  th { background: #f1f5f9; }
  .mono { font-family: ui-monospace, monospace; }
  .disclaimer { background: #f8fafc; border: 1px solid #cbd5e1; padding: 12px; font-size: 12px; color: #334155; }
</style>
</head>
<body>
  <h1>CHEMDESIGN X — Engineering Calculation Report</h1>
  <p><strong>Project:</strong> ${projectTitle}<br/>
     <strong>Calculation:</strong> ${calcTitle} (${envelope.subMethod})<br/>
     <strong>Validation Status:</strong> ${envelope.status.toUpperCase()} · <strong>Design Maturity:</strong> ${envelope.designLevel}<br/>
     <strong>Generated:</strong> ${new Date(envelope.timestamp).toLocaleString()}</p>

  <h2>1. Key Engineering Results</h2>
  <table>
    <thead><tr><th>Parameter</th><th>Value</th><th>Unit</th></tr></thead>
    <tbody>
      ${metrics.map((m) => `<tr><td>${m.label}</td><td class="mono">${m.value}</td><td class="mono">${m.unit}</td></tr>`).join('')}
    </tbody>
  </table>

  <h2>2. Intermediate Calculation Trace</h2>
  <table>
    <thead><tr><th>Step</th><th>Equation</th><th>Substitution</th><th>Value</th><th>Unit</th></tr></thead>
    <tbody>
      ${envelope.intermediateSteps
        .map(
          (s) =>
            `<tr><td>${s.label}</td><td class="mono">${s.equation}</td><td class="mono">${s.substitution}</td><td class="mono">${Number(s.value).toPrecision(5)}</td><td class="mono">${s.unit}</td></tr>`
        )
        .join('')}
    </tbody>
  </table>

  <h2>3. Engineering Assumptions & Limitations</h2>
  <ul>${envelope.assumptions.map((a) => `<li>${a}</li>`).join('')}</ul>
  <ul>${envelope.limitations.map((l) => `<li><strong>Limitation:</strong> ${l}</li>`).join('')}</ul>
  ${envelope.warnings.length ? `<h3>Warnings</h3><ul>${envelope.warnings.map((w) => `<li>${w}</li>`).join('')}</ul>` : ''}

  <h2>4. Authoritative References</h2>
  <ul>
    ${refs.map((r) => `<li><strong>${r.equationName}</strong> — ${r.referenceTitle} (${r.editionAndSection})</li>`).join('')}
  </ul>

  <div class="disclaimer">
    <strong>Engineering Responsibility Notice:</strong> Outputs generated by CHEMDESIGN X represent preliminary/conceptual engineering calculations. They do not constitute a certified mechanical design, final HAZOP sign-off, or statutory regulatory approval.
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${calcTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_report.html`;
  a.click();
  URL.revokeObjectURL(url);
}

export const EnvelopeDiagnosticsPanel: React.FC<{
  envelope: CalculationEnvelope<Record<string, unknown>, unknown>;
  title: string;
  projectTitle: string;
  metrics: Array<{ label: string; value: string; unit: string }>;
  onSaveToProject?: () => void;
  savedFlag?: boolean;
}> = ({ envelope, title, projectTitle, metrics, onSaveToProject, savedFlag }) => {
  const refs = envelope.referenceIds.map((id) => ENGINEERING_REFERENCES[id]).filter(Boolean);

  return (
    <div className="space-y-6">
      {/* Status Banner (non-hue-only: explicit icon + text) */}
      <div
        className={`flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl border ${
          envelope.status === 'failed'
            ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
            : envelope.status === 'warning'
            ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
            : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
        }`}
      >
        <div className="flex items-center gap-3">
          {envelope.status === 'failed' ? (
            <XCircle className="w-5 h-5 shrink-0" />
          ) : envelope.status === 'warning' ? (
            <AlertTriangle className="w-5 h-5 shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          )}
          <div>
            <p className="text-sm font-semibold">
              {envelope.status === 'failed'
                ? 'Calculation Failed — Review Input Violations'
                : envelope.status === 'warning'
                ? 'Converged with Engineering Warnings'
                : 'Calculation Converged (Preliminary Design)'}
            </p>
            <p className="text-xs opacity-85">
              Method: {envelope.subMethod} · Design Level: {envelope.designLevel}
              {envelope.convergence &&
                ` · Iterations: ${envelope.convergence.iterations} · Residual: ${envelope.convergence.residual.toExponential(2)}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onSaveToProject && envelope.status !== 'failed' && (
            <button
              type="button"
              onClick={onSaveToProject}
              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-900 hover:opacity-90 flex items-center gap-1.5 cursor-pointer"
            >
              <BookmarkCheck className="w-3.5 h-3.5" />
              {savedFlag ? 'Saved to Project' : 'Save to Project'}
            </button>
          )}
          {envelope.status !== 'failed' && (
            <button
              type="button"
              onClick={() => downloadCalculationReportHtml(projectTitle, title, envelope, metrics)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-current/25 hover:bg-black/5 dark:hover:bg-white/5 flex items-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              Download Report
            </button>
          )}
        </div>
      </div>

      {/* Errors */}
      {envelope.errors.length > 0 && (
        <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-900 bg-white dark:bg-slate-900 space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-400">
            Validation & Solver Errors
          </h4>
          <ul className="list-disc pl-5 text-sm text-rose-800 dark:text-rose-300 space-y-1">
            {envelope.errors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Warnings */}
      {envelope.warnings.length > 0 && (
        <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-900 bg-white dark:bg-slate-900 space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
            Engineering Warnings & Applicability Notes
          </h4>
          <ul className="list-disc pl-5 text-sm text-amber-900 dark:text-amber-200 space-y-1">
            {envelope.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Intermediate Steps Table */}
      {envelope.intermediateSteps.length > 0 && (
        <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-slate-900">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Intermediate Calculation Sequence
            </h4>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Step</th>
                  <th className="py-2.5 px-4 font-medium">Equation</th>
                  <th className="py-2.5 px-4 font-medium">Substitution</th>
                  <th className="py-2.5 px-4 font-medium text-right">Value</th>
                  <th className="py-2.5 px-4 font-medium">Unit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {envelope.intermediateSteps.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">{s.label}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-600 dark:text-slate-300">{s.equation}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-500 dark:text-slate-400">{s.substitution}</td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right font-semibold text-slate-900 dark:text-slate-100">
                      {Number.isFinite(s.value) ? Number(s.value.toPrecision(5)).toString() : 'NaN'}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-500 dark:text-slate-400">{s.unit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Assumptions, Limitations, References */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-white dark:bg-slate-900 space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            Assumptions & Scope Limitations
          </h4>
          <ul className="list-disc pl-4 text-xs text-slate-600 dark:text-slate-300 space-y-1">
            {envelope.assumptions.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
            {envelope.limitations.map((l, i) => (
              <li key={`lim-${i}`} className="text-amber-800 dark:text-amber-300">
                Limitation: {l}
              </li>
            ))}
          </ul>
        </div>
        <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-white dark:bg-slate-900 space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            Verified Engineering References
          </h4>
          <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
            {refs.map((r) => (
              <li key={r.id}>
                <span className="font-semibold text-slate-900 dark:text-slate-100">{r.equationName}</span>
                <span className="block text-slate-500 dark:text-slate-400">
                  {r.referenceTitle} · {r.editionAndSection}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
