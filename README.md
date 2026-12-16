# CHEMDESIGN X — Integrated Chemical Plant Design Environment

**Design. Simulate. Engineer.**

CHEMDESIGN X is a modular, SI-normalized chemical engineering design, simulation, and process safety software platform built with TypeScript, Express, Vite, and React.

## Implemented Engineering Departments

1. **Module 01 — Separation Equipment Design** (`src/engine/separation.ts`): Binary McCabe-Thiele Distillation + Fair/Souders-Brown Hydraulics, Multicomponent Fenske-Underwood-Gilliland + Kirkbride feed stage, Packed Gas Absorption/Stripping (Kremser & HTU-NTU), Liquid-Liquid Extraction, Fixed-Bed Adsorption (Langmuir & Thomas breakthrough).
2. **Module 02 — Heat Transfer Equipment Design** (`src/engine/heatTransfer.ts`): Shell-and-Tube (TEMA), Double-Pipe, Plate, Condenser, and Reboiler rating using LMTD + Bowman-Mueller-Nagle $F_t$ correction, Dittus-Boelter/Sieder-Tate tube-side, Kern shell-side correlation, fouling resistances, and pressure drop.
3. **Module 03 — Chemical Reactor Design** (`src/engine/reactor.ts`): Batch, CSTR, Multi-CSTR cascade, and isothermal/non-isothermal jacketed PFR using explicit Arrhenius kinetics and RK4 numerical ODE integration.
4. **Module 04 — Fluid Flow & Hydraulic Design** (`src/engine/fluidFlow.ts`): Colebrook-White friction factor solver, Darcy-Weisbach major/minor losses, Total Dynamic Head, shaft/motor power, $NPSH_a$, and pump-vs-system operating intersection.
5. **Module 05 — Process Simulation & Flowsheet Design** (`src/engine/simulation.ts`): Interactive SVG PFD editor separated cleanly from topology validation and sequential modular steady-state simulation with Rachford-Rice isothermal flash.
6. **Module 06 — Industrial Process Safety** (`src/engine/safety.ts`): Guideword HAZOP worksheet with 5×5 risk matrix, chemical operating envelope checks, API 520 preliminary relief orifice screening, and Pasquill-Gifford Gaussian plume screening.

## Directory Structure

```text
├── server.ts                  # Express backend API & Vite dev middleware
├── src/
│   ├── engine/                # Framework-agnostic SI calculation engines
│   │   ├── units.ts           # Dimensional analysis & unit conversions
│   │   ├── thermo.ts          # Component database, Antoine, NRTL, Peng-Robinson
│   │   ├── references.ts      # Authoritative equation & reference registry
│   │   ├── separation.ts
│   │   ├── heatTransfer.ts
│   │   ├── reactor.ts
│   │   ├── fluidFlow.ts
│   │   ├── simulation.ts
│   │   └── safety.ts
│   ├── context/               # Workspace & project persistence context
│   └── components/            # Landing page, workspace, module UIs, SVG plotter
└── tests/
    └── validation.test.ts     # Automated engineering validation test suite
```

## Quick Commands

```bash
npm install
npm test        # Run engineering validation test suite
npm run lint    # TypeScript static type-check
npm run dev     # Start Express + Vite dev server on port 3000
npm run build   # Build production client bundle
```

## Engineering Responsibility Notice

Calculations represent **preliminary and conceptual engineering sizing** only. Outputs do not replace licensed professional engineering review, ASME/TEMA mechanical certification, or statutory HAZOP/PSV approval.
