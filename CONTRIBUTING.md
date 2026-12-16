# Contributing to CHEMDESIGN X

## Engineering Standards
1. **Separation of Concerns**: All physical property models, equations, and numerical solvers must live in `src/engine/` with zero React or DOM imports.
2. **SI Normalization**: Every calculation function accepts and returns SI base units (`K`, `Pa`, `mol/s`, `kg/s`, `m`, `W`). UI unit conversion happens strictly via `src/engine/units.ts`.
3. **Traceability**: Every new calculation method must add an entry to `src/engine/references.ts` documenting variables, units, assumptions, limitations, and textbook/standard citations.
4. **Validation Required**: Add at least one analytical or published textbook benchmark test in `tests/validation.test.ts` and verify `npm test` and `npm run lint` pass before submitting changes.
