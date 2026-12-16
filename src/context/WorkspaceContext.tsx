import React, { createContext, useContext, useEffect, useState } from 'react';
import { CalculationEnvelope, EngineeringProject, ModuleId } from '../engine/types';

export type AppRoute =
  | 'landing'
  | 'dashboard'
  | 'projects'
  | 'separation'
  | 'heat_transfer'
  | 'reactor'
  | 'fluid_flow'
  | 'simulation'
  | 'safety'
  | 'reports'
  | 'references'
  | 'settings';

export type UnitPreset = 'si' | 'plant_metric' | 'imperial';

interface WorkspaceContextValue {
  route: AppRoute;
  setRoute: (r: AppRoute) => void;
  isDark: boolean;
  toggleTheme: () => void;
  unitPreset: UnitPreset;
  setUnitPreset: (p: UnitPreset) => void;
  projects: EngineeringProject[];
  activeProject: EngineeringProject;
  setActiveProjectId: (id: string) => void;
  createProject: (name: string, description: string, fluidSystem: string) => void;
  renameProject: (id: string, newName: string) => void;
  duplicateProject: (id: string) => void;
  deleteProject: (id: string) => void;
  importProjectJson: (jsonText: string) => { ok: boolean; message: string };
  recordCalculation: (
    moduleId: ModuleId,
    title: string,
    summary: string,
    envelope: CalculationEnvelope<Record<string, unknown>, unknown>,
    equipmentTag?: string
  ) => void;
  runCalculationApi: <TOut, TSeries = unknown>(
    endpoint: string,
    payload: unknown
  ) => Promise<CalculationEnvelope<TOut, TSeries>>;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
}

const STORAGE_KEY = 'chemdesign_x_projects_v1';
const THEME_KEY = 'chemdesign_x_theme_v1';

function makeDefaultProject(): EngineeringProject {
  const now = new Date().toISOString();
  return {
    id: 'proj-default-01',
    name: 'Aromatics Separation & Recovery Unit',
    description:
      'Starter chemical plant design project for Benzene–Toluene fractionation, overhead cooling, reactor sizing, and relief screening.',
    processFluidSystem: 'Benzene / Toluene',
    createdAt: now,
    updatedAt: now,
    validationStatus: 'draft',
    equipment: [],
    streams: [],
    calculationHistory: [],
    designAssumptions: [
      'Preliminary engineering basis prior to detailed mechanical & HAZOP sign-off',
      'All internal engine calculations standardized on SI units',
    ],
    references: ['mccabe_thiele', 'kern_heat_exchanger', 'fogler_reactors'],
    revisions: [
      {
        id: 'rev-1',
        timestamp: now,
        author: 'Process Design Lead',
        summary: 'Initialized blank project workspace (no pre-populated synthetic results)',
      },
    ],
  };
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [route, setRoute] = useState<AppRoute>('landing');
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });
  const [unitPreset, setUnitPreset] = useState<UnitPreset>('plant_metric');
  const [searchQuery, setSearchQuery] = useState('');

  const [projects, setProjects] = useState<EngineeringProject[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage failure
    }
    return [makeDefaultProject()];
  });

  const [activeProjectId, setActiveProjectId] = useState<string>(() => projects[0]?.id ?? 'proj-default-01');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  // Sync projects to localStorage and server store
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
    } catch {
      // ignore
    }
  }, [projects]);

  useEffect(() => {
    fetch('/api/projects')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.projects && Array.isArray(data.projects) && data.projects.length > 0) {
          setProjects((prev) => {
            const ids = new Set(prev.map((p) => p.id));
            const merged = [...prev];
            for (const sp of data.projects as EngineeringProject[]) {
              if (!ids.has(sp.id)) merged.push(sp);
            }
            return merged;
          });
        }
      })
      .catch(() => {
        // Offline or local-only fallback active
      });
  }, []);

  const persistProjectToServer = (proj: EngineeringProject) => {
    fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(proj),
    }).catch(() => {
      // ignore offline error
    });
  };

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? projects[0];

  const toggleTheme = () => setIsDark((d) => !d);

  const createProject = (name: string, description: string, fluidSystem: string) => {
    const now = new Date().toISOString();
    const newProj: EngineeringProject = {
      id: `proj-${Date.now()}`,
      name: name.trim() || 'Untitled Process Project',
      description: description.trim() || 'Chemical plant preliminary design project.',
      processFluidSystem: fluidSystem.trim() || 'User-defined system',
      createdAt: now,
      updatedAt: now,
      validationStatus: 'draft',
      equipment: [],
      streams: [],
      calculationHistory: [],
      designAssumptions: ['Preliminary design calculations stored in SI base units'],
      references: [],
      revisions: [{ id: `rev-${Date.now()}`, timestamp: now, author: 'Engineer', summary: 'Project created' }],
    };
    setProjects((prev) => [newProj, ...prev]);
    setActiveProjectId(newProj.id);
    persistProjectToServer(newProj);
  };

  const renameProject = (id: string, newName: string) => {
    if (!newName.trim()) return;
    const now = new Date().toISOString();
    setProjects((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const updated = {
          ...p,
          name: newName.trim(),
          updatedAt: now,
          revisions: [
            { id: `rev-${Date.now()}`, timestamp: now, author: 'Engineer', summary: `Renamed project to "${newName.trim()}"` },
            ...p.revisions,
          ],
        };
        persistProjectToServer(updated);
        return updated;
      })
    );
  };

  const duplicateProject = (id: string) => {
    const orig = projects.find((p) => p.id === id);
    if (!orig) return;
    const now = new Date().toISOString();
    const copy: EngineeringProject = {
      ...structuredClone(orig),
      id: `proj-${Date.now()}`,
      name: `${orig.name} (Copy)`,
      createdAt: now,
      updatedAt: now,
      revisions: [{ id: `rev-${Date.now()}`, timestamp: now, author: 'Engineer', summary: `Duplicated from "${orig.name}"` }],
    };
    setProjects((prev) => [copy, ...prev]);
    setActiveProjectId(copy.id);
    persistProjectToServer(copy);
  };

  const deleteProject = (id: string) => {
    setProjects((prev) => {
      if (prev.length <= 1) return prev;
      const filtered = prev.filter((p) => p.id !== id);
      if (activeProjectId === id) setActiveProjectId(filtered[0].id);
      return filtered;
    });
    fetch(`/api/projects/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
  };

  const importProjectJson = (jsonText: string): { ok: boolean; message: string } => {
    try {
      const parsed = JSON.parse(jsonText) as EngineeringProject;
      if (!parsed || typeof parsed !== 'object' || !parsed.name || !Array.isArray(parsed.calculationHistory)) {
        return { ok: false, message: 'Invalid CHEMDESIGN X project JSON schema.' };
      }
      const imported: EngineeringProject = {
        ...parsed,
        id: `proj-imp-${Date.now()}`,
        updatedAt: new Date().toISOString(),
      };
      setProjects((prev) => [imported, ...prev]);
      setActiveProjectId(imported.id);
      persistProjectToServer(imported);
      return { ok: true, message: `Imported project "${imported.name}".` };
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : 'Failed to parse JSON file.' };
    }
  };

  const recordCalculation = (
    moduleId: ModuleId,
    title: string,
    summary: string,
    envelope: CalculationEnvelope<Record<string, unknown>, unknown>,
    equipmentTag?: string
  ) => {
    const now = new Date().toISOString();
    setProjects((prev) =>
      prev.map((p) => {
        if (p.id !== activeProject.id) return p;
        const historyEntry = {
          id: `calc-${Date.now()}`,
          moduleId,
          title,
          timestamp: now,
          status: envelope.status,
          summary,
          envelope,
        };
        const tag = equipmentTag || `${moduleId.toUpperCase()}-${p.equipment.length + 101}`;
        const existingIdx = p.equipment.findIndex((e) => e.tag === tag);
        const updatedEq = [...p.equipment];
        const newEq = {
          id: existingIdx >= 0 ? updatedEq[existingIdx].id : `eq-${Date.now()}`,
          tag,
          name: title,
          moduleId,
          subType: envelope.subMethod,
          updatedAt: now,
          summary,
          lastCalculation: envelope,
        };
        if (existingIdx >= 0) updatedEq[existingIdx] = newEq;
        else updatedEq.unshift(newEq);

        const mergedRefs = Array.from(new Set([...p.references, ...envelope.referenceIds]));
        const hasIssues = envelope.status === 'failed' || envelope.warnings.length > 0;
        const updated: EngineeringProject = {
          ...p,
          updatedAt: now,
          validationStatus: hasIssues ? 'needs_review' : 'validated',
          equipment: updatedEq,
          calculationHistory: [historyEntry, ...p.calculationHistory],
          references: mergedRefs,
          revisions: [
            {
              id: `rev-${Date.now()}`,
              timestamp: now,
              author: 'Engineer',
              summary: `Recorded ${title} (${envelope.status})`,
            },
            ...p.revisions,
          ],
        };
        persistProjectToServer(updated);
        return updated;
      })
    );
  };

  const runCalculationApi = async <TOut, TSeries = unknown>(
    endpoint: string,
    payload: unknown
  ): Promise<CalculationEnvelope<TOut, TSeries>> => {
    const resp = await fetch(`/api/calculate/${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data?.error || `Calculation API returned HTTP ${resp.status}.`);
    }
    return data as CalculationEnvelope<TOut, TSeries>;
  };

  return (
    <WorkspaceContext.Provider
      value={{
        route,
        setRoute,
        isDark,
        toggleTheme,
        unitPreset,
        setUnitPreset,
        projects,
        activeProject,
        setActiveProjectId,
        createProject,
        renameProject,
        duplicateProject,
        deleteProject,
        importProjectJson,
        recordCalculation,
        runCalculationApi,
        searchQuery,
        setSearchQuery,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
};

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}
