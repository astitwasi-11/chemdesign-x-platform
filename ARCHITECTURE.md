# System Architecture — CHEMDESIGN X

## Layered Engineering Architecture

```text
+-------------------------------------------------------------------+
|  Presentation Layer (React 19 + TypeScript + Tailwind CSS v4)     |
|  - LandingPage, WorkspaceShell, 6 Module UIs, SVG ScientificPlot  |
|  - UnitNumberInput converts user units <-> SI via units.ts        |
+---------------------------------+---------------------------------+
                                  | HTTP JSON (SI Inputs -> CalculationEnvelope)
                                  v
+-------------------------------------------------------------------+
|  Backend API & Persistence Layer (Express + Node.js, server.ts)   |
|  - POST /api/calculate/:engine                                    |
|  - GET/POST/DELETE /api/projects (.data/projects.json + local)    |
+---------------------------------+---------------------------------+
                                  | Direct TypeScript Module Calls
                                  v
+-------------------------------------------------------------------+
|  Scientific Computation Core (src/engine/*)                       |
|  - units.ts | thermo.ts | references.ts                           |
|  - separation.ts | heatTransfer.ts | reactor.ts                   |
|  - fluidFlow.ts | simulation.ts | safety.ts                       |
+-------------------------------------------------------------------+
```

## Key Architectural Invariants
- **Strict Engine/UI Separation**: No thermodynamic or transport equations reside inside React components.
- **SI Base Standardization**: Every calculation payload entering `src/engine/*` uses canonical SI units (`K`, `Pa`, `m`, `kg/s`, `mol/s`, `W`).
- **Diagram vs. Simulation Decoupling**: The PFD editor tracks `dirtyDiagram` state and topology validity separately from the Sequential Modular solver (`simulation.ts`).
- **Reproducible Envelopes**: Every engine returns a `CalculationEnvelope<TOutputs, TSeries>` containing status, design maturity (`preliminary`), intermediate steps, assumptions, limitations, warnings, errors, and reference IDs.
