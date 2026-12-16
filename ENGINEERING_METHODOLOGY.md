# Engineering Methodology & Technical Basis

## 1. Unit Conversion & Dimensional Consistency (`src/engine/units.ts`)
- Distinguishes `temperature_abs` (`K`, `°C`, `°F`, `°R`) from `temperature_diff` (`ΔK`, `Δ°C`, `Δ°F`, `Δ°R`).
- Rejects dimensionally incompatible conversions (e.g., `°C -> Δ°C`, `m -> kg`) and physical bound violations (`T < 0 K`).

## 2. Thermodynamics & Physical Properties (`src/engine/thermo.ts`)
- **Component Constants**: Molar mass, critical properties ($T_c, P_c, \omega$), normal boiling point, liquid density, viscosity, thermal conductivity, latent heat, and Antoine constants sourced from *Perry's Chemical Engineers' Handbook* (8th Ed.) and *NIST Chemistry WebBook*.
- **NRTL Activity Coefficient Gating**: NRTL is enabled **only** for pairs with verified binary parameters (`Ethanol–Water` and `Methanol–Water`). All other pairs reject NRTL rather than guessing interaction parameters.
- **Peng-Robinson EOS**: Cubic compressibility solver returning vapor and liquid roots $Z_V, Z_L$ and fugacity coefficients $\phi_V, \phi_L$.

## 3. Calculation Engines
- **Separation (`separation.ts`)**: McCabe-Thiele stage stepping under CMO, q-line intersection + tangent pinch check for $R_{\min}$, Fair/Souders-Brown flooding velocity, Fenske-Underwood-Gilliland + Kirkbride shortcut multicomponent sizing, Kremser & HTU-NTU absorption/extraction, and Langmuir/Thomas fixed-bed adsorption breakthrough curves.
- **Heat Transfer (`heatTransfer.ts`)**: Energy balance & Second Law temperature-cross rejection, LMTD with Bowman-Mueller-Nagle $F_t$ correction, Dittus-Boelter / Sieder-Tate tube-side $h_i$, Kern triangular-pitch shell-side $h_o$, wall + fouling thermal resistances, and tube/shell pressure drop estimation.
- **Reactors (`reactor.ts`)**: Explicit user-supplied Arrhenius parameters ($k_0, E_a$), analytical/Newton CSTR & multi-CSTR cascade sizing, and 4th-order Runge-Kutta (RK4) integration for isothermal and non-isothermal jacketed PFRs and Batch reactors.
- **Fluid Flow (`fluidFlow.ts`)**: Haaland-seeded Colebrook-White iterative friction factor solver, Darcy-Weisbach major + Crane $K$-factor minor losses, $NPSH_a$ cavitation margin, and parabolic pump vs. system curve intersection.
- **Process Simulation (`simulation.ts`)**: Topology validator, Rachford-Rice isothermal flash solver, unit models (`feed`, `mixer`, `splitter`, `pump`, `compressor`, `heater`, `flash`, `reactor`, `distillation`, `absorber`), and sequential modular convergence residual tracking.
- **Process Safety (`safety.ts`)**: Guideword HAZOP worksheet with 5×5 risk matrix, chemical flash-point/auto-ignition/MAWP envelope checks, API 520 preliminary orifice screening, and Pasquill-Gifford Gaussian plume screening.
