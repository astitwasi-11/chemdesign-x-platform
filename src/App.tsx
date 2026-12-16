/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Activity,
  BookOpen,
  FileText,
  Flame,
  FolderKanban,
  Gauge,
  GitBranch,
  Home,
  Layers,
  LayoutDashboard,
  Menu,
  Moon,
  Search,
  Settings,
  ShieldAlert,
  Sun,
  X,
} from 'lucide-react';
import { AppRoute, WorkspaceProvider, useWorkspace } from './context/WorkspaceContext';
import { LandingPage } from './components/LandingPage';
import {
  DashboardView,
  ProjectsView,
  ReferencesView,
  ReportsView,
  SettingsView,
} from './components/WorkspacePages';
import { SeparationModule } from './components/modules/SeparationModule';
import { HeatTransferModule } from './components/modules/HeatTransferModule';
import { ReactorModule } from './components/modules/ReactorModule';
import { FluidFlowModule } from './components/modules/FluidFlowModule';
import { SimulationModule } from './components/modules/SimulationModule';
import { SafetyModule } from './components/modules/SafetyModule';

const SIDEBAR_ITEMS: Array<{ id: AppRoute; label: string; icon: React.ReactNode }> = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
  { id: 'projects', label: 'My Projects', icon: <FolderKanban className="w-4 h-4" /> },
  { id: 'separation', label: 'Separation', icon: <Layers className="w-4 h-4" /> },
  { id: 'heat_transfer', label: 'Heat Transfer', icon: <Flame className="w-4 h-4" /> },
  { id: 'reactor', label: 'Reactor Design', icon: <Activity className="w-4 h-4" /> },
  { id: 'fluid_flow', label: 'Fluid Flow', icon: <Gauge className="w-4 h-4" /> },
  { id: 'simulation', label: 'Process Simulation', icon: <GitBranch className="w-4 h-4" /> },
  { id: 'safety', label: 'Process Safety', icon: <ShieldAlert className="w-4 h-4" /> },
  { id: 'reports', label: 'Reports', icon: <FileText className="w-4 h-4" /> },
  { id: 'references', label: 'References', icon: <BookOpen className="w-4 h-4" /> },
  { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
];

const WorkspaceShell: React.FC = () => {
  const {
    route,
    setRoute,
    isDark,
    toggleTheme,
    projects,
    activeProject,
    setActiveProjectId,
    searchQuery,
    setSearchQuery,
  } = useWorkspace();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (route === 'landing') {
    return <LandingPage />;
  }

  const quickSearchMatches = searchQuery.trim()
    ? SIDEBAR_ITEMS.filter((item) => item.label.toLowerCase().includes(searchQuery.toLowerCase()))
    : [];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-14 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 flex items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setRoute('landing')}
            className="font-display font-bold tracking-tight text-base text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            CHEMDESIGN X
          </button>
        </div>

        <div className="flex items-center gap-3 flex-1 max-w-xl justify-end sm:justify-between">
          {/* Active Project Selector */}
          <select
            value={activeProject.id}
            onChange={(e) => setActiveProjectId(e.target.value)}
            aria-label="Active engineering project"
            className="hidden sm:block max-w-[230px] px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 truncate"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          {/* Functional Module Search */}
          <div className="relative hidden md:block w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Jump to module..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:border-cyan-600"
            />
            {quickSearchMatches.length > 0 && (
              <div className="absolute left-0 right-0 mt-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg py-1 z-50">
                {quickSearchMatches.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setRoute(m.id);
                      setSearchQuery('');
                    }}
                    className="w-full text-left px-3 py-1.5 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                  >
                    {m.icon}
                    <span>{m.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle light or dark theme"
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setRoute('landing')}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" /> Overview
          </button>
        </div>
      </header>

      <div className="flex-1 flex">
        {/* Left Sidebar */}
        <aside
          className={`${
            mobileMenuOpen ? 'block fixed inset-y-14 left-0 z-30' : 'hidden'
          } lg:block w-60 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 no-print`}
        >
          <nav aria-label="Engineering Departments" className="space-y-1">
            {SIDEBAR_ITEMS.map((item) => {
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setRoute(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-cyan-700 text-white dark:bg-cyan-600'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Workspace Canvas */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-[1440px]">
          {route === 'dashboard' && <DashboardView />}
          {route === 'projects' && <ProjectsView />}
          {route === 'separation' && <SeparationModule />}
          {route === 'heat_transfer' && <HeatTransferModule />}
          {route === 'reactor' && <ReactorModule />}
          {route === 'fluid_flow' && <FluidFlowModule />}
          {route === 'simulation' && <SimulationModule />}
          {route === 'safety' && <SafetyModule />}
          {route === 'reports' && <ReportsView />}
          {route === 'references' && <ReferencesView />}
          {route === 'settings' && <SettingsView />}
        </main>
      </div>
    </div>
  );
};

export default function App() {
  return (
    <WorkspaceProvider>
      <WorkspaceShell />
    </WorkspaceProvider>
  );
}
