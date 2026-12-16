import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BookOpen,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Flame,
  FolderKanban,
  Gauge,
  GitBranch,
  Layers,
  Plus,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import { AppRoute, UnitPreset, useWorkspace } from '../context/WorkspaceContext';
import { ENGINEERING_REFERENCES } from '../engine/references';
import { COMPONENT_DB } from '../engine/thermo';
import { downloadCalculationReportHtml } from './EngineeringUI';

export const DashboardView: React.FC = () => {
  const { activeProject, setRoute } = useWorkspace();

  const modules: Array<{ id: AppRoute; title: string; subtitle: string; icon: React.ReactNode }> = [
    {
      id: 'separation',
      title: '01. Separation Equipment',
      subtitle: 'Distillation, Absorption, Extraction, Adsorption',
      icon: <Layers className="w-5 h-5 text-cyan-700 dark:text-cyan-400" />,
    },
    {
      id: 'heat_transfer',
      title: '02. Heat Transfer Design',
      subtitle: 'TEMA Shell-and-Tube, LMTD, Kern Rating',
      icon: <Flame className="w-5 h-5 text-cyan-700 dark:text-cyan-400" />,
    },
    {
      id: 'reactor',
      title: '03. Chemical Reactors',
      subtitle: 'Batch, CSTR, Multi-CSTR, Non-isothermal PFR',
      icon: <Activity className="w-5 h-5 text-cyan-700 dark:text-cyan-400" />,
    },
    {
      id: 'fluid_flow',
      title: '04. Fluid Flow & Pumps',
      subtitle: 'Darcy-Weisbach, Colebrook-White, NPSHa',
      icon: <Gauge className="w-5 h-5 text-cyan-700 dark:text-cyan-400" />,
    },
    {
      id: 'simulation',
      title: '05. Process Simulation',
      subtitle: 'Flowsheet PFD, Rachford-Rice Flash, Balances',
      icon: <GitBranch className="w-5 h-5 text-cyan-700 dark:text-cyan-400" />,
    },
    {
      id: 'safety',
      title: '06. Industrial Safety',
      subtitle: 'HAZOP Matrix, API 520 Relief, Dispersion',
      icon: <ShieldAlert className="w-5 h-5 text-cyan-700 dark:text-cyan-400" />,
    },
  ];

  const validationWarnings = activeProject.calculationHistory.flatMap((c) =>
    [...c.envelope.errors, ...c.envelope.warnings].map((msg) => ({
      calcTitle: c.title,
      severity: c.envelope.errors.length > 0 ? 'Error' : 'Warning',
      msg,
    }))
  );

  return (
    <div className="space-y-8">
      {/* Project Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <p className="text-xs font-mono text-cyan-700 dark:text-cyan-400 uppercase tracking-wider">
            Active Engineering Project
          </p>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {activeProject.name}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
            {activeProject.description}
          </p>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400 mt-2">
            <span>System: {activeProject.processFluidSystem}</span>
            <span aria-hidden="true">·</span>
            <span>Equipment Records: {activeProject.equipment.length}</span>
            <span aria-hidden="true">·</span>
            <span>Calculations Run: {activeProject.calculationHistory.length}</span>
            <span aria-hidden="true">·</span>
            <span>Status: {activeProject.validationStatus.replace('_', ' ')}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setRoute('projects')}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Manage Projects
          </button>
          <button
            type="button"
            onClick={() => setRoute('reports')}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-cyan-700 text-white hover:bg-cyan-800 dark:bg-cyan-600 cursor-pointer"
          >
            Project Reports
          </button>
        </div>
      </div>

      {/* Engineering Departments */}
      <section className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
          Engineering Departments
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {modules.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setRoute(m.id)}
              className="text-left p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-cyan-600 dark:hover:border-cyan-500 transition-colors flex flex-col justify-between gap-4 cursor-pointer"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{m.title}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{m.subtitle}</p>
                </div>
                {m.icon}
              </div>
              <span className="text-xs font-medium text-cyan-700 dark:text-cyan-400 inline-flex items-center gap-1">
                Open Workbench <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Recent Calculations & Validation Notifications (Real data only; clean empty states) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Recent Project Calculations
            </h2>
            <span className="text-xs font-mono text-slate-500">{activeProject.calculationHistory.length} runs</span>
          </div>
          {activeProject.calculationHistory.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No calculations recorded in this project yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Open any engineering department above, run a solver, and click &ldquo;Save to Project&rdquo; to populate traceable calculation records here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {activeProject.calculationHistory.slice(0, 6).map((c) => (
                <div key={c.id} className="px-4 py-3 flex items-center justify-between gap-4 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{c.title}</p>
                    <p className="text-slate-500 dark:text-slate-400 mt-0.5">{c.summary}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-mono uppercase text-[11px] text-cyan-700 dark:text-cyan-400">
                      {c.status}
                    </span>
                    <p className="text-[11px] text-slate-400">{new Date(c.timestamp).toLocaleTimeString()}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Validation & Revision Log
            </h2>
          </div>
          <div className="p-4 space-y-3 text-xs">
            {validationWarnings.length === 0 ? (
              <p className="text-slate-500 dark:text-slate-400">
                No active calculation warnings or convergence errors in this project.
              </p>
            ) : (
              validationWarnings.slice(0, 5).map((w, idx) => (
                <div key={idx} className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                  <span className="font-semibold text-amber-900 dark:text-amber-200">{w.calcTitle}: </span>
                  <span className="text-amber-800 dark:text-amber-300">{w.msg}</span>
                </div>
              ))
            )}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
              <p className="font-semibold text-slate-700 dark:text-slate-300">Latest Revisions</p>
              {activeProject.revisions.slice(0, 4).map((r) => (
                <div key={r.id} className="text-slate-500 dark:text-slate-400 flex justify-between gap-2">
                  <span className="truncate">{r.summary}</span>
                  <span className="font-mono shrink-0">{new Date(r.timestamp).toLocaleDateString()}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ProjectsView: React.FC = () => {
  const {
    projects,
    activeProject,
    setActiveProjectId,
    createProject,
    renameProject,
    duplicateProject,
    deleteProject,
    importProjectJson,
  } = useWorkspace();

  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newFluid, setNewFluid] = useState('');
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState('');
  const [importMsg, setImportMsg] = useState('');

  const handleExportJson = (projId: string) => {
    const p = projects.find((x) => x.id === projId);
    if (!p) return;
    const blob = new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${p.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.chemdesign.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importProjectJson(String(reader.result ?? ''));
      setImportMsg(res.message);
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FolderKanban className="w-6 h-6 text-cyan-700 dark:text-cyan-400" />
            My Engineering Projects
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Create, organize, duplicate, import, and export structured plant design files.
          </p>
        </div>
        <label className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-2 cursor-pointer">
          <Upload className="w-4 h-4" />
          Import Project JSON
          <input type="file" accept=".json" onChange={handleImportFile} className="hidden" />
        </label>
      </div>

      {importMsg && (
        <div className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200">
          {importMsg}
        </div>
      )}

      {/* New Project Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!newName.trim()) return;
          createProject(newName, newDesc, newFluid);
          setNewName('');
          setNewDesc('');
          setNewFluid('');
        }}
        className="border border-slate-200 dark:border-slate-800 rounded-xl p-5 bg-white dark:bg-slate-900 grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
      >
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Project Name</label>
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Methanol Synthesis Loop"
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Fluid System</label>
          <input
            type="text"
            value={newFluid}
            onChange={(e) => setNewFluid(e.target.value)}
            placeholder="Methanol / Water"
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Description</label>
          <input
            type="text"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Preliminary distillation & heat integration"
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 text-xs font-semibold text-white bg-cyan-700 hover:bg-cyan-800 rounded-lg inline-flex items-center justify-center gap-1.5 h-[38px] cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Create Project
        </button>
      </form>

      {/* Project List */}
      <div className="space-y-3">
        {projects.map((p) => {
          const isActive = p.id === activeProject.id;
          return (
            <div
              key={p.id}
              className={`border rounded-xl p-5 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-4 ${
                isActive
                  ? 'border-cyan-600 dark:border-cyan-500'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="space-y-1 max-w-2xl">
                {renameId === p.id ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={renameVal}
                      onChange={(e) => setRenameVal(e.target.value)}
                      className="px-2.5 py-1 text-sm rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        renameProject(p.id, renameVal);
                        setRenameId(null);
                      }}
                      className="px-2.5 py-1 text-xs font-semibold bg-cyan-700 text-white rounded cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                ) : (
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    {p.name} {isActive && <span className="text-xs font-mono text-cyan-700 dark:text-cyan-400 ml-2">(Active)</span>}
                  </h3>
                )}
                <p className="text-xs text-slate-600 dark:text-slate-400">{p.description}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  {p.processFluidSystem} · {p.calculationHistory.length} calculations · Updated {new Date(p.updatedAt).toLocaleString()}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!isActive && (
                  <button
                    type="button"
                    onClick={() => setActiveProjectId(p.id)}
                    className="px-3 py-1.5 text-xs font-semibold bg-slate-900 text-white dark:bg-white dark:text-slate-900 rounded-lg cursor-pointer"
                  >
                    Open
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setRenameId(p.id);
                    setRenameVal(p.name);
                  }}
                  className="px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Rename
                </button>
                <button
                  type="button"
                  onClick={() => duplicateProject(p.id)}
                  className="px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" /> Duplicate
                </button>
                <button
                  type="button"
                  onClick={() => handleExportJson(p.id)}
                  className="px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> JSON
                </button>
                {projects.length > 1 && (
                  <button
                    type="button"
                    onClick={() => deleteProject(p.id)}
                    aria-label={`Delete ${p.name}`}
                    className="p-1.5 text-xs text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-900 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const ReportsView: React.FC = () => {
  const { activeProject } = useWorkspace();
  const [compareIds, setCompareIds] = useState<[string, string]>(['', '']);

  const exportProjectCsv = () => {
    const rows = ['Timestamp,Module,Title,Status,Summary'];
    activeProject.calculationHistory.forEach((c) => {
      rows.push(`"${c.timestamp}","${c.moduleId}","${c.title}","${c.status}","${c.summary.replaceAll('"', '""')}"`);
    });
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProject.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_summary.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const c1 = activeProject.calculationHistory.find((c) => c.id === compareIds[0]);
  const c2 = activeProject.calculationHistory.find((c) => c.id === compareIds[1]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Engineering Calculation Reports & Alternative Comparison
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Export auditable HTML/Print-PDF reports, CSV summaries, and compare saved calculation alternatives.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 text-xs font-semibold border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Print / Save PDF
          </button>
          <button
            type="button"
            onClick={exportProjectCsv}
            disabled={activeProject.calculationHistory.length === 0}
            className="px-3.5 py-2 text-xs font-semibold bg-cyan-700 text-white rounded-lg hover:bg-cyan-800 disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" /> Export CSV Log
          </button>
        </div>
      </div>

      {activeProject.calculationHistory.length === 0 ? (
        <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center bg-white dark:bg-slate-900">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            No saved calculations in &ldquo;{activeProject.name}&rdquo;
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Run calculations in any department and save them to the project to generate reports or compare design cases.
          </p>
        </div>
      ) : (
        <>
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-4 font-semibold">Calculation Title</th>
                  <th className="py-3 px-4 font-semibold">Module</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Summary</th>
                  <th className="py-3 px-4 font-semibold text-right">Export</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {activeProject.calculationHistory.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">{c.title}</td>
                    <td className="py-3 px-4 font-mono">{c.moduleId}</td>
                    <td className="py-3 px-4 font-mono uppercase">{c.status}</td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{c.summary}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          downloadCalculationReportHtml(
                            activeProject.name,
                            c.title,
                            c.envelope,
                            c.envelope.intermediateSteps.map((s) => ({
                              label: s.label,
                              value: s.value.toPrecision(4),
                              unit: s.unit,
                            }))
                          )
                        }
                        className="px-2.5 py-1 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" /> HTML Report
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {activeProject.calculationHistory.length >= 2 && (
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-5 bg-white dark:bg-slate-900 space-y-4">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Compare Design Alternatives
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <select
                  value={compareIds[0]}
                  onChange={(e) => setCompareIds([e.target.value, compareIds[1]])}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="">Select Case A...</option>
                  {activeProject.calculationHistory.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({new Date(c.timestamp).toLocaleTimeString()})
                    </option>
                  ))}
                </select>
                <select
                  value={compareIds[1]}
                  onChange={(e) => setCompareIds([compareIds[0], e.target.value])}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="">Select Case B...</option>
                  {activeProject.calculationHistory.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({new Date(c.timestamp).toLocaleTimeString()})
                    </option>
                  ))}
                </select>
              </div>
              {c1 && c2 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  {[c1, c2].map((item, i) => (
                    <div key={item.id} className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        Case {i === 0 ? 'A' : 'B'}: {item.title}
                      </p>
                      <p className="text-slate-500">{item.summary}</p>
                      <div className="space-y-1 font-mono pt-1">
                        {item.envelope.intermediateSteps.map((st) => (
                          <div key={st.id} className="flex justify-between">
                            <span className="text-slate-600 dark:text-slate-400">{st.label}</span>
                            <span>
                              {st.value.toPrecision(4)} {st.unit}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export const ReferencesView: React.FC = () => {
  const [filter, setFilter] = useState('');
  const refs = useMemo(() => {
    const q = filter.toLowerCase().trim();
    return Object.values(ENGINEERING_REFERENCES).filter(
      (r) =>
        !q ||
        r.equationName.toLowerCase().includes(q) ||
        r.referenceTitle.toLowerCase().includes(q)
    );
  }, [filter]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-cyan-700 dark:text-cyan-400" />
            Engineering Equation Registry & Property Database
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Verified calculation equations, operating bounds, assumptions, and chemical component constants.
          </p>
        </div>
        <input
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter equations or references..."
          className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 w-64"
        />
      </div>

      <div className="space-y-4">
        {refs.map((r) => (
          <div key={r.id} className="border border-slate-200 dark:border-slate-800 rounded-xl p-5 bg-white dark:bg-slate-900 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">{r.equationName}</h2>
              <span className="text-xs font-mono text-slate-500">v{r.implementationVersion}</span>
            </div>
            <p className="font-mono text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3 text-cyan-800 dark:text-cyan-300 overflow-x-auto">
              {r.expression}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="font-semibold text-slate-700 dark:text-slate-300 mb-1">Assumptions</p>
                <ul className="list-disc pl-4 text-slate-600 dark:text-slate-400 space-y-0.5">
                  {r.assumptions.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-semibold text-slate-700 dark:text-slate-300 mb-1">Limitations & Source</p>
                <ul className="list-disc pl-4 text-slate-600 dark:text-slate-400 space-y-0.5">
                  {r.limitations.map((l, i) => (
                    <li key={i}>{l}</li>
                  ))}
                </ul>
                <p className="mt-2 font-medium text-slate-800 dark:text-slate-200">
                  Reference: {r.referenceTitle} ({r.editionAndSection})
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Validated Chemical Component Database Table */}
      <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-slate-900">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            Validated Chemical Component Property Database (Perry&apos;s / NIST)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <tr>
                <th className="py-2.5 px-4">Component</th>
                <th className="py-2.5 px-4">CAS</th>
                <th className="py-2.5 px-4 text-right">MW (g/mol)</th>
                <th className="py-2.5 px-4 text-right">NBP (°C)</th>
                <th className="py-2.5 px-4 text-right">Tc (K)</th>
                <th className="py-2.5 px-4 text-right">Pc (bar)</th>
                <th className="py-2.5 px-4">Antoine Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
              {Object.values(COMPONENT_DB).map((c) => (
                <tr key={c.id}>
                  <td className="py-2 px-4 font-sans font-medium text-slate-900 dark:text-white">
                    {c.name} ({c.formula})
                  </td>
                  <td className="py-2 px-4 text-slate-500">{c.cas}</td>
                  <td className="py-2 px-4 text-right">{c.molarMassGPerMol.toFixed(2)}</td>
                  <td className="py-2 px-4 text-right">{c.normalBoilingPointC.toFixed(1)}</td>
                  <td className="py-2 px-4 text-right">{c.tcK.toFixed(1)}</td>
                  <td className="py-2 px-4 text-right">{c.pcBar.toFixed(2)}</td>
                  <td className="py-2 px-4 font-sans text-slate-500">{c.antoine.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const SettingsView: React.FC = () => {
  const { isDark, toggleTheme, unitPreset, setUnitPreset } = useWorkspace();

  return (
    <div className="max-w-2xl space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Workspace Settings</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Configure appearance and default engineering unit display conventions.
        </p>
      </div>

      <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-5 bg-white dark:bg-slate-900 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">Appearance Theme</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Switch between clinical light surface mode and dark engineering console.
            </p>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            {isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          </button>
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800 pt-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">Default Unit System</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              All backend engines normalize strictly to SI; this selects default UI field units.
            </p>
          </div>
          <select
            value={unitPreset}
            onChange={(e) => setUnitPreset(e.target.value as UnitPreset)}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            <option value="plant_metric">Plant Metric (°C, bar, kmol/h)</option>
            <option value="si">Strict SI (K, Pa, mol/s)</option>
            <option value="imperial">US Customary (°F, psi, lb/h)</option>
          </select>
        </div>
      </div>
    </div>
  );
};
