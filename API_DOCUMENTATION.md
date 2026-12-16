# API Documentation — CHEMDESIGN X

All calculation endpoints accept **SI base units** (`K`, `Pa`, `m`, `kg/s`, `mol/s`, `W`) and return a standardized `CalculationEnvelope`.

## Health & Metadata Endpoints
- `GET /api/health` — Returns service health and timestamp.
- `GET /api/components` — Returns the validated `COMPONENT_DB` chemical property records.
- `GET /api/references` — Returns all `ENGINEERING_REFERENCES` records.

## Calculation Endpoints (`POST /api/calculate/:engine`)
- `POST /api/calculate/binary-distillation` — McCabe-Thiele + Fair/Souders-Brown column sizing.
- `POST /api/calculate/multicomponent-distillation` — Fenske-Underwood-Gilliland + Kirkbride shortcut sizing.
- `POST /api/calculate/absorption` — Kremser & HTU-NTU gas absorption / stripping.
- `POST /api/calculate/extraction` — Multistage countercurrent liquid-liquid extraction.
- `POST /api/calculate/adsorption` — Fixed-bed Langmuir & Thomas breakthrough model.
- `POST /api/calculate/heat-exchanger` — LMTD + $F_t$ + Kern shell-and-tube rating.
- `POST /api/calculate/reactor` — Batch, CSTR, Multi-CSTR, and RK4 PFR sizing.
- `POST /api/calculate/fluid-flow` — Colebrook-White, Darcy-Weisbach, $NPSH_a$, and pump curve intersection.
- `POST /api/calculate/simulation` — Steady-state sequential modular flowsheet solver.
- `POST /api/calculate/relief-sizing` — API 520 preliminary orifice sizing (screening only).
- `POST /api/calculate/gaussian-dispersion` — Pasquill-Gifford downwind concentration screening.

## Project Persistence Endpoints
- `GET /api/projects` — Lists saved engineering projects from `.data/projects.json`.
- `POST /api/projects` — Creates or updates an `EngineeringProject` record.
- `DELETE /api/projects/:id` — Deletes a project by ID.
