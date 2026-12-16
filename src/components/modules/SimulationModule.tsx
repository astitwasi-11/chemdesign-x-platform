import React, { useState } from 'react';
import { CheckCircle2, Loader2, Play, Plus, Trash2, Unlink } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { COMPONENT_DB, ThermoModelId } from '../../engine/thermo';
import {
  FlowsheetEdge,
  FlowsheetNode,
  FlowsheetSimulationOutputs,
  UnitBlockType,
  validateFlowsheetTopology,
} from '../../engine/simulation';
import { CalculationEnvelope } from '../../engine/types';
import { EnvelopeDiagnosticsPanel } from '../EngineeringUI';

const INITIAL_NODES: FlowsheetNode[] = [
  {
    id: 'n-feed',
    tag: 'FEED-1',
    name: 'Process Feed',
    type: 'feed',
    x: 60,
    y: 130,
    params: { tempK: 365.15, pressurePa: 101325, molarFlowMolS: 10, z_benzene: 0.5, z_toluene: 0.5 },
  },
  {
    id: 'n-heater',
    tag: 'E-101',
    name: 'Preheater',
    type: 'heater',
    x: 240,
    y: 130,
    params: { outletTempK: 368.15, pressureDropPa: 0 },
  },
  {
    id: 'n-flash',
    tag: 'V-101',
    name: 'Flash Separator',
    type: 'flash',
    x: 430,
    y: 130,
    params: { tempK: 368.15, pressurePa: 101325 },
  },
  {
    id: 'n-vap',
    tag: 'PROD-V',
    name: 'Overhead Vapor',
    type: 'product',
    x: 630,
    y: 60,
    params: {},
  },
  {
    id: 'n-liq',
    tag: 'PROD-L',
    name: 'Bottoms Liquid',
    type: 'product',
    x: 630,
    y: 200,
    params: {},
  },
];

const INITIAL_EDGES: FlowsheetEdge[] = [
  { id: 'e-1', name: 'S-01', sourceNodeId: 'n-feed', sourcePort: 'out', targetNodeId: 'n-heater', targetPort: 'in' },
  { id: 'e-2', name: 'S-02', sourceNodeId: 'n-heater', sourcePort: 'out', targetNodeId: 'n-flash', targetPort: 'in' },
  { id: 'e-3', name: 'S-03', sourceNodeId: 'n-flash', sourcePort: 'vapor', targetNodeId: 'n-vap', targetPort: 'in' },
  { id: 'e-4', name: 'S-04', sourceNodeId: 'n-flash', sourcePort: 'liquid', targetNodeId: 'n-liq', targetPort: 'in' },
];

export const SimulationModule: React.FC = () => {
  const { activeProject, runCalculationApi, recordCalculation } = useWorkspace();
  const [thermoModel, setThermoModel] = useState<ThermoModelId>('raoults_ideal');
  const [componentIds, setComponentIds] = useState<string[]>(['benzene', 'toluene']);
  const [nodes, setNodes] = useState<FlowsheetNode[]>(INITIAL_NODES);
  const [edges, setEdges] = useState<FlowsheetEdge[]>(INITIAL_EDGES);
  const [selectedNodeId, setSelectedNodeId] = useState<string>('n-flash');
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [simResult, setSimResult] = useState<CalculationEnvelope<FlowsheetSimulationOutputs> | null>(null);
  const [dirtyDiagram, setDirtyDiagram] = useState(true);

  const topoStatus = validateFlowsheetTopology(nodes, edges, componentIds, thermoModel);
  const selectedNode = nodes.find((n) => n.id === selectedNodeId) ?? null;

  const addUnitBlock = (type: UnitBlockType) => {
    const id = `n-${Date.now()}`;
    const prefix: Record<UnitBlockType, string> = {
      feed: 'FEED',
      product: 'PROD',
      mixer: 'MIX',
      splitter: 'SPL',
      pump: 'P',
      compressor: 'K',
      heater: 'E',
      flash: 'V',
      reactor: 'R',
      distillation: 'T',
      absorber: 'C',
    };
    const newNode: FlowsheetNode = {
      id,
      tag: `${prefix[type]}-${nodes.length + 101}`,
      name: `${type.charAt(0).toUpperCase() + type.slice(1)} Unit`,
      type,
      x: 160 + (nodes.length % 4) * 120,
      y: 80 + ((nodes.length * 45) % 180),
      params:
        type === 'heater'
          ? { outletTempK: 360, pressureDropPa: 0 }
          : type === 'flash'
          ? { tempK: 365, pressurePa: 101325 }
          : type === 'pump'
          ? { outletPressurePa: 300000, efficiency: 0.75 }
          : type === 'reactor'
          ? { conversion: 0.7, reactantId: componentIds[0], productId: componentIds[1] ?? componentIds[0] }
          : {},
    };
    setNodes([...nodes, newNode]);
    setSelectedNodeId(id);
    setDirtyDiagram(true);
  };

  const handlePortClick = (nodeId: string) => {
    if (!connectSourceId) {
      setConnectSourceId(nodeId);
      return;
    }
    if (connectSourceId === nodeId) {
      setConnectSourceId(null);
      return;
    }
    const sourceNode = nodes.find((n) => n.id === connectSourceId);
    const existingOut = edges.filter((e) => e.sourceNodeId === connectSourceId);
    let sourcePort = 'out';
    if (sourceNode?.type === 'flash') sourcePort = existingOut.length === 0 ? 'vapor' : 'liquid';
    if (sourceNode?.type === 'distillation') sourcePort = existingOut.length === 0 ? 'distillate' : 'bottoms';

    const newEdge: FlowsheetEdge = {
      id: `e-${Date.now()}`,
      name: `S-${String(edges.length + 1).padStart(2, '0')}`,
      sourceNodeId: connectSourceId,
      sourcePort,
      targetNodeId: nodeId,
      targetPort: 'in',
    };
    setEdges([...edges, newEdge]);
    setConnectSourceId(null);
    setDirtyDiagram(true);
  };

  const handleRunSimulation = async () => {
    setLoading(true);
    setSavedFlag(false);
    try {
      const res = await runCalculationApi<FlowsheetSimulationOutputs>('simulation', {
        thermoModel,
        componentIds,
        nodes,
        edges,
      });
      setSimResult(res);
      setDirtyDiagram(false);
    } finally {
      setLoading(false);
    }
  };

  const paletteTypes: Array<{ type: UnitBlockType; label: string }> = [
    { type: 'feed', label: 'Feed' },
    { type: 'mixer', label: 'Mixer' },
    { type: 'splitter', label: 'Splitter' },
    { type: 'pump', label: 'Pump' },
    { type: 'compressor', label: 'Compressor' },
    { type: 'heater', label: 'Heater/Cooler' },
    { type: 'flash', label: 'Flash Drum' },
    { type: 'reactor', label: 'Reactor' },
    { type: 'distillation', label: 'Distillation' },
    { type: 'absorber', label: 'Absorber' },
    { type: 'product', label: 'Product' },
  ];

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
            Module 05 · Process Simulation & Flowsheet Environment
          </p>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            Interactive Process Flow Diagram (PFD) & Steady-State Solver
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Diagram editing is strictly separated from simulation execution. Validate topology and click &ldquo;Execute Flowsheet Solver&rdquo; to converge mass and energy balances.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-mono px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700">
            {dirtyDiagram || !simResult
              ? 'Diagram Modified (Not Solved)'
              : simResult.outputs.converged
              ? `Converged (${simResult.outputs.iterationsExecuted} iter)`
              : 'Solver Failed'}
          </span>
          <button
            type="button"
            onClick={handleRunSimulation}
            disabled={loading || !topoStatus.valid}
            className="px-4 py-2 text-xs font-semibold text-white bg-cyan-700 hover:bg-cyan-800 disabled:opacity-50 rounded-lg inline-flex items-center gap-2 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            Execute Flowsheet Solver
          </button>
        </div>
      </div>

      {/* Component Basis & Thermo Selection */}
      <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-slate-700 dark:text-slate-300">Active Components:</span>
          {Object.values(COMPONENT_DB)
            .slice(0, 8)
            .map((c) => {
              const active = componentIds.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setComponentIds((prev) =>
                      prev.includes(c.id) ? (prev.length > 1 ? prev.filter((x) => x !== c.id) : prev) : [...prev, c.id]
                    );
                    setDirtyDiagram(true);
                  }}
                  className={`px-2.5 py-1 rounded-md border font-medium cursor-pointer ${
                    active
                      ? 'bg-cyan-700 text-white border-cyan-700'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {c.name}
                </button>
              );
            })}
        </div>
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-700 dark:text-slate-300">Thermo Package:</span>
          <select
            value={thermoModel}
            onChange={(e) => {
              setThermoModel(e.target.value as ThermoModelId);
              setDirtyDiagram(true);
            }}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            <option value="raoults_ideal">Raoult&apos;s Law (Ideal VLE)</option>
            <option value="peng_robinson">Peng-Robinson EOS</option>
            <option value="soave_redlich_kwong">Soave-Redlich-Kwong EOS</option>
          </select>
        </div>
      </div>

      {/* Equipment Palette */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-semibold text-slate-500 mr-2">Add Block:</span>
        {paletteTypes.map((b) => (
          <button
            key={b.type}
            type="button"
            onClick={() => addUnitBlock(b.type)}
            className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-cyan-600 inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" /> {b.label}
          </button>
        ))}
      </div>

      {/* Topology check banner */}
      {!topoStatus.valid && (
        <div className="p-3 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-800 dark:text-rose-200">
          <strong>Topology Validation Required:</strong> {topoStatus.errors.join(' ')}
        </div>
      )}

      {/* PFD Canvas + Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-950 overflow-hidden">
          <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between text-xs text-slate-500">
            <span>Drag blocks to position · Click &ldquo;Connect&rdquo; on two blocks to wire a stream</span>
            {connectSourceId && (
              <button
                type="button"
                onClick={() => setConnectSourceId(null)}
                className="text-cyan-700 dark:text-cyan-400 font-semibold cursor-pointer"
              >
                Cancel Connection
              </button>
            )}
          </div>
          <svg
            viewBox="0 0 760 320"
            className="w-full h-[340px] select-none"
            onMouseMove={(e) => {
              if (!draggingId) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const x = Math.max(10, Math.min(640, ((e.clientX - rect.left) / rect.width) * 760 - 55));
              const y = Math.max(10, Math.min(250, ((e.clientY - rect.top) / rect.height) * 320 - 25));
              setNodes((prev) => prev.map((n) => (n.id === draggingId ? { ...n, x, y } : n)));
            }}
            onMouseUp={() => setDraggingId(null)}
          >
            <defs>
              <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#0891b2" />
              </marker>
            </defs>

            {/* Streams */}
            {edges.map((edge) => {
              const s = nodes.find((n) => n.id === edge.sourceNodeId);
              const t = nodes.find((n) => n.id === edge.targetNodeId);
              if (!s || !t) return null;
              const x1 = s.x + 110;
              const y1 = s.y + 28;
              const x2 = t.x;
              const y2 = t.y + 28;
              const mx = (x1 + x2) / 2;
              return (
                <g key={edge.id}>
                  <path
                    d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
                    fill="none"
                    stroke="#0891b2"
                    strokeWidth={2}
                    markerEnd="url(#arrow)"
                  />
                  <text x={mx} y={(y1 + y2) / 2 - 6} textAnchor="middle" className="fill-slate-600 dark:fill-slate-400 text-[10px] font-mono">
                    {edge.name}
                  </text>
                </g>
              );
            })}

            {/* Unit Nodes */}
            {nodes.map((node) => {
              const isSelected = node.id === selectedNodeId;
              const isConnectSrc = node.id === connectSourceId;
              return (
                <g
                  key={node.id}
                  transform={`translate(${node.x}, ${node.y})`}
                  onMouseDown={() => {
                    setSelectedNodeId(node.id);
                    setDraggingId(node.id);
                  }}
                  className="cursor-move"
                >
                  <rect
                    width={110}
                    height={56}
                    rx={8}
                    className={`${
                      isSelected
                        ? 'fill-white dark:fill-slate-900 stroke-cyan-600'
                        : 'fill-white dark:fill-slate-900 stroke-slate-300 dark:stroke-slate-700'
                    }`}
                    strokeWidth={isSelected || isConnectSrc ? 2 : 1.2}
                  />
                  <text x={10} y={20} className="fill-cyan-700 dark:fill-cyan-400 text-[10px] font-mono font-bold">
                    {node.tag}
                  </text>
                  <text x={10} y={36} className="fill-slate-900 dark:fill-white text-[11px] font-semibold">
                    {node.name.slice(0, 14)}
                  </text>
                  <text x={10} y={48} className="fill-slate-400 text-[9px] uppercase font-mono">
                    {node.type}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Unit Property Inspector */}
        <div className="lg:col-span-4 border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-white dark:bg-slate-900 space-y-4">
          {selectedNode ? (
            <>
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                <div>
                  <p className="text-xs font-mono text-cyan-700 dark:text-cyan-400">{selectedNode.tag}</p>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{selectedNode.name}</h3>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handlePortClick(selectedNode.id)}
                    className="px-2.5 py-1 text-[11px] font-semibold rounded border border-cyan-600 text-cyan-700 dark:text-cyan-400 cursor-pointer"
                  >
                    {connectSourceId ? 'Connect Here' : 'Wire Stream'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNodes(nodes.filter((n) => n.id !== selectedNode.id));
                      setEdges(edges.filter((e) => e.sourceNodeId !== selectedNode.id && e.targetNodeId !== selectedNode.id));
                      setSelectedNodeId('');
                      setDirtyDiagram(true);
                    }}
                    aria-label="Remove block"
                    className="p-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-3 text-xs">
                {selectedNode.type === 'feed' && (
                  <>
                    <div>
                      <label className="block font-semibold mb-1">Feed Molar Flow (mol/s)</label>
                      <input
                        type="number"
                        value={Number(selectedNode.params.molarFlowMolS ?? 10)}
                        onChange={(e) => {
                          setNodes(
                            nodes.map((n) =>
                              n.id === selectedNode.id
                                ? { ...n, params: { ...n.params, molarFlowMolS: Number(e.target.value) } }
                                : n
                            )
                          );
                          setDirtyDiagram(true);
                        }}
                        className="w-full px-2.5 py-1.5 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Feed Temperature (K)</label>
                      <input
                        type="number"
                        value={Number(selectedNode.params.tempK ?? 350)}
                        onChange={(e) => {
                          setNodes(
                            nodes.map((n) =>
                              n.id === selectedNode.id ? { ...n, params: { ...n.params, tempK: Number(e.target.value) } } : n
                            )
                          );
                          setDirtyDiagram(true);
                        }}
                        className="w-full px-2.5 py-1.5 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </div>
                  </>
                )}

                {selectedNode.type === 'heater' && (
                  <div>
                    <label className="block font-semibold mb-1">Outlet Temperature (K)</label>
                    <input
                      type="number"
                      value={Number(selectedNode.params.outletTempK ?? 368)}
                      onChange={(e) => {
                        setNodes(
                          nodes.map((n) =>
                            n.id === selectedNode.id ? { ...n, params: { ...n.params, outletTempK: Number(e.target.value) } } : n
                          )
                        );
                        setDirtyDiagram(true);
                      }}
                      className="w-full px-2.5 py-1.5 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                )}

                {selectedNode.type === 'flash' && (
                  <>
                    <div>
                      <label className="block font-semibold mb-1">Flash Temperature (K)</label>
                      <input
                        type="number"
                        value={Number(selectedNode.params.tempK ?? 368)}
                        onChange={(e) => {
                          setNodes(
                            nodes.map((n) =>
                              n.id === selectedNode.id ? { ...n, params: { ...n.params, tempK: Number(e.target.value) } } : n
                            )
                          );
                          setDirtyDiagram(true);
                        }}
                        className="w-full px-2.5 py-1.5 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Flash Pressure (Pa)</label>
                      <input
                        type="number"
                        value={Number(selectedNode.params.pressurePa ?? 101325)}
                        onChange={(e) => {
                          setNodes(
                            nodes.map((n) =>
                              n.id === selectedNode.id ? { ...n, params: { ...n.params, pressurePa: Number(e.target.value) } } : n
                            )
                          );
                          setDirtyDiagram(true);
                        }}
                        className="w-full px-2.5 py-1.5 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </div>
                  </>
                )}

                {selectedNode.type === 'pump' && (
                  <div>
                    <label className="block font-semibold mb-1">Outlet Pressure (Pa)</label>
                    <input
                      type="number"
                      value={Number(selectedNode.params.outletPressurePa ?? 300000)}
                      onChange={(e) => {
                        setNodes(
                          nodes.map((n) =>
                            n.id === selectedNode.id
                              ? { ...n, params: { ...n.params, outletPressurePa: Number(e.target.value) } }
                              : n
                          )
                        );
                        setDirtyDiagram(true);
                      }}
                      className="w-full px-2.5 py-1.5 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                )}

                {/* Connected streams */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1">
                  <p className="font-semibold text-slate-600 dark:text-slate-400">Connected Streams</p>
                  {edges
                    .filter((e) => e.sourceNodeId === selectedNode.id || e.targetNodeId === selectedNode.id)
                    .map((e) => (
                      <div key={e.id} className="flex items-center justify-between text-[11px] font-mono">
                        <span>
                          {e.name} ({e.sourcePort} → {e.targetPort})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEdges(edges.filter((x) => x.id !== e.id));
                            setDirtyDiagram(true);
                          }}
                          className="text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="Disconnect stream"
                        >
                          <Unlink className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            </>
          ) : (
            <p className="text-xs text-slate-500">Select a unit block on the PFD canvas to inspect parameters.</p>
          )}
        </div>
      </div>

      {/* Stream & Unit Results */}
      {simResult && simResult.status !== 'failed' && (
        <div className="space-y-6">
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-slate-900">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Converged Stream Material & Energy Balance Table
              </h2>
              <span className="text-xs font-mono text-slate-500">
                Mass Balance Error: {simResult.outputs.massBalanceErrorPct.toFixed(4)}%
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <tr>
                    <th className="py-2.5 px-4">Stream</th>
                    <th className="py-2.5 px-4">From → To</th>
                    <th className="py-2.5 px-4 text-right">T (°C)</th>
                    <th className="py-2.5 px-4 text-right">P (bar)</th>
                    <th className="py-2.5 px-4 text-right">Molar Flow (mol/s)</th>
                    <th className="py-2.5 px-4 text-right">Mass Flow (kg/s)</th>
                    <th className="py-2.5 px-4 text-right">Vapor Frac</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                  {simResult.outputs.streams.map((s) => (
                    <tr key={s.edgeId}>
                      <td className="py-2 px-4 font-semibold text-cyan-700 dark:text-cyan-400">{s.name}</td>
                      <td className="py-2 px-4 font-sans text-slate-700 dark:text-slate-300">
                        {s.fromTag} → {s.toTag}
                      </td>
                      <td className="py-2 px-4 text-right">{(s.tempK - 273.15).toFixed(2)}</td>
                      <td className="py-2 px-4 text-right">{(s.pressurePa / 1e5).toFixed(2)}</td>
                      <td className="py-2 px-4 text-right">{s.totalMolarFlowMolS.toFixed(3)}</td>
                      <td className="py-2 px-4 text-right">{s.totalMassFlowKgS.toFixed(4)}</td>
                      <td className="py-2 px-4 text-right">{s.vaporFraction.toFixed(3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <EnvelopeDiagnosticsPanel
            envelope={simResult as unknown as CalculationEnvelope<Record<string, unknown>, unknown>}
            title="Flowsheet Process Simulation"
            projectTitle={activeProject.name}
            metrics={simResult.outputs.units.map((u) => ({
              label: `${u.tag} (${u.type})`,
              value: u.dutyW !== 0 ? `${(u.dutyW / 1000).toFixed(1)} kW duty` : `${(u.powerW / 1000).toFixed(2)} kW power`,
              unit: u.notes,
            }))}
            savedFlag={savedFlag}
            onSaveToProject={() => {
              recordCalculation(
                'simulation',
                `Flowsheet Run (${thermoModel})`,
                `${simResult.outputs.streams.length} streams converged, mass error ${simResult.outputs.massBalanceErrorPct.toFixed(4)}%`,
                simResult as unknown as CalculationEnvelope<Record<string, unknown>, unknown>,
                'PFD-100'
              );
              setSavedFlag(true);
            }}
          />
        </div>
      )}
    </div>
  );
};
