# Changelog

## v1.0.0 — Initial Engineering Release
- Implemented SI dimensional analysis and unit conversion engine across 23 physical quantities (`src/engine/units.ts`).
- Implemented validated chemical property database (`COMPONENT_DB`) with Antoine VLE, NRTL binary gating, and Peng-Robinson EOS (`src/engine/thermo.ts`).
- Implemented all six engineering calculation engines (`separation`, `heatTransfer`, `reactor`, `fluidFlow`, `simulation`, `safety`) exposed via Express `/api/calculate/*`.
- Implemented Public Landing Page, Central Engineering Workspace, Project JSON/CSV/HTML Report export, interactive SVG scientific plotter, and PFD flowsheet editor.
- Added automated engineering validation test suite (`tests/validation.test.ts`).
