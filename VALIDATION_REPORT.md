# Validation & Testing Report — CHEMDESIGN X

## 1. Automated Engineering Validation Suite (`tests/validation.test.ts`)
Executed via `npm test` (`tsx --test tests/validation.test.ts`):

| Test Suite | Benchmark / Check | Expected / Tolerance | Outcome |
|---|---|---|---|
| Unit Conversion Engine | `100 °C -> K`, `212 °F -> °C`, `18 Δ°F -> Δ°C`, `1 atm -> kPa`, dimensional incompatibility rejection | `< 1e-4` error & throws on mismatch | Verified |
| Thermodynamics | Water Antoine $P_{sat}(100\,^\circ\text{C}) \approx 101.325\text{ kPa}$; Benzene-Toluene equimolar $T_b \approx 92.1\,^\circ\text{C}$; NRTL gating | `< 0.2%` on Antoine; `90–94 °C` bubble pt | Verified |
| Module 01A: Binary Distillation | Benzene-Toluene ($z_F=0.44, x_D=0.974, x_B=0.0235, R=3.5$), $D+B=F$ closure, invalid $R < R_{\min}$ rejection | $10\text{–}16$ stages, exact mass balance | Verified |
| Module 01B–E: FUG, Absorption, Extraction, Adsorption | Fenske-Underwood-Gilliland C3/C4/C5 split; Kremser $A=1.4, 90\%$ recovery ($3.783$ stages); Extraction & Thomas curve | Within $\pm 0.02$ stages of analytical Kremser | Verified |
| Module 02: Heat Transfer | 1-2 Shell-and-Tube rating ($Q = 840\text{ kW}$, $F_t > 0.85$) & Second-Law temperature-cross failure | Exact $Q$, clean failure on $T_{c,in} > T_{h,out}$ | Verified |
| Module 03: Reactor Design | 1st-order isothermal PFR RK4 vs analytical $V = (v_0/k)\ln(1/(1-X))$ & CSTR analytical formula | `< 0.01%` relative deviation | Verified |
| Module 04: Fluid Flow | Colebrook-White at $Re=100{,}000, \varepsilon/D=0.00045$; $NPSH_a$ & operating point intersection | $f \in (0.019, 0.021)$ | Verified |
| Module 05: Process Simulation | Benzene-Toluene preheater + Rachford-Rice flash topology & mass balance closure | `< 0.001%` mass balance error | Verified |
| Module 06: Process Safety | 5×5 risk matrix, API 520 orifice sizing, Pasquill-Gifford Class D dispersion, Benzene flash-point envelope check | Consistent screening & hazard flagging | Verified |

## 2. Known Engineering Limitations
- All outputs represent **preliminary sizing and screening**.
- Rigorous MESH tray-by-tray distillation enthalpy balances, Bell-Delaware shell-side leakage streams, ASME Section VIII mechanical wall thickness, and certified DIERS two-phase relief sizing are outside current scope and explicitly disclosed in every calculation envelope.
- Automated test passage confirms mathematical consistency of implemented equations against benchmarks; it does not replace independent licensed engineering review.
