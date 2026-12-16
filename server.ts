/**
 * CHEMDESIGN X — Backend Engineering API & Server Entry Point
 * Separates scientific computation endpoints (/api/calculate/*) from React UI
 * and mounts Vite middlewares cleanly in development mode.
 */

import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { ENGINEERING_REFERENCES } from './src/engine/references';
import { COMPONENT_DB } from './src/engine/thermo';
import {
  runAbsorption,
  runAdsorption,
  runBinaryDistillation,
  runLiquidExtraction,
  runMulticomponentFUG,
} from './src/engine/separation';
import { runHeatExchangerDesign } from './src/engine/heatTransfer';
import { runReactorDesign } from './src/engine/reactor';
import { runFluidFlowDesign } from './src/engine/fluidFlow';
import { runFlowsheetSimulation } from './src/engine/simulation';
import { runGaussianDispersion, runReliefSizing } from './src/engine/safety';
import { EngineeringProject } from './src/engine/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '.data');
const PROJECTS_FILE = path.join(DATA_DIR, 'projects.json');

function ensureDataStore(): EngineeringProject[] {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(PROJECTS_FILE)) {
      fs.writeFileSync(PROJECTS_FILE, JSON.stringify([], null, 2), 'utf-8');
      return [];
    }
    const raw = fs.readFileSync(PROJECTS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveProjectsStore(projects: EngineeringProject[]): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(PROJECTS_FILE, JSON.stringify(projects, null, 2), 'utf-8');
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'CHEMDESIGN X Engineering Engine',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/components', (_req, res) => {
    res.json({ components: Object.values(COMPONENT_DB) });
  });

  app.get('/api/references', (_req, res) => {
    res.json({ references: Object.values(ENGINEERING_REFERENCES) });
  });

  app.post('/api/calculate/:engine', (req, res) => {
    const engine = req.params.engine;
    const payload = req.body;
    if (!payload || typeof payload !== 'object') {
      res.status(400).json({ error: 'Request body must be a valid JSON object.' });
      return;
    }

    try {
      switch (engine) {
        case 'binary-distillation':
          res.json(runBinaryDistillation(payload));
          return;
        case 'multicomponent-distillation':
          res.json(runMulticomponentFUG(payload));
          return;
        case 'absorption':
          res.json(runAbsorption(payload));
          return;
        case 'extraction':
          res.json(runLiquidExtraction(payload));
          return;
        case 'adsorption':
          res.json(runAdsorption(payload));
          return;
        case 'heat-exchanger':
          res.json(runHeatExchangerDesign(payload));
          return;
        case 'reactor':
          res.json(runReactorDesign(payload));
          return;
        case 'fluid-flow':
          res.json(runFluidFlowDesign(payload));
          return;
        case 'simulation':
          res.json(runFlowsheetSimulation(payload));
          return;
        case 'relief-sizing':
          res.json(runReliefSizing(payload));
          return;
        case 'gaussian-dispersion':
          res.json(runGaussianDispersion(payload));
          return;
        default:
          res.status(404).json({ error: `Unknown calculation engine "${engine}".` });
          return;
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unexpected engineering solver failure.';
      res.status(422).json({ error: message });
    }
  });

  // Project persistence API
  app.get('/api/projects', (_req, res) => {
    const projects = ensureDataStore();
    res.json({ projects });
  });

  app.post('/api/projects', (req, res) => {
    const incoming = req.body as EngineeringProject;
    if (!incoming || !incoming.id || !incoming.name) {
      res.status(400).json({ error: 'Project must include id and name.' });
      return;
    }
    const projects = ensureDataStore();
    const idx = projects.findIndex((p) => p.id === incoming.id);
    if (idx >= 0) {
      projects[idx] = incoming;
    } else {
      projects.unshift(incoming);
    }
    saveProjectsStore(projects);
    res.json({ project: incoming });
  });

  app.delete('/api/projects/:id', (req, res) => {
    const projects = ensureDataStore();
    const filtered = projects.filter((p) => p.id !== req.params.id);
    saveProjectsStore(filtered);
    res.json({ deleted: req.params.id });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CHEMDESIGN X server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
