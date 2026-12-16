/**
 * Authoritative Engineering References Registry.
 * Every implemented calculation engine links directly to verified records below.
 */

import { EngineeringReference } from './types';

export const ENGINEERING_REFERENCES: Record<string, EngineeringReference> = {
  mccabe_thiele: {
    id: 'mccabe_thiele',
    equationName: 'McCabe-Thiele Graphical / Stage-by-Stage Binary Distillation Method',
    expression: 'y_n+1 = (R/(R+1)) x_n + x_D/(R+1);  y_m+1 = (L_bar/V_bar) x_m - (B/V_bar) x_B',
    variables: [
      { symbol: 'R', description: 'External reflux ratio (L/D)', unit: 'dimensionless' },
      { symbol: 'x_D, x_B', description: 'Distillate and bottoms light-key mole fractions', unit: 'mol/mol' },
      { symbol: 'q', description: 'Feed thermal condition fraction (saturated liquid = 1, saturated vapor = 0)', unit: 'dimensionless' },
      { symbol: 'alpha', description: 'Relative volatility (y*(1-x)) / (x*(1-y*))', unit: 'dimensionless' },
    ],
    applicableConditions: 'Binary mixtures with constant molar overflow (equal molar enthalpies of vaporization) and negligible heat of mixing.',
    assumptions: [
      'Constant molar overflow (CMO) in rectifying and stripping sections',
      'Isobaric column operation or specified constant pressure drop',
      'Total condenser returning saturated liquid reflux',
      'Theoretical equilibrium stages (Murphree efficiency applied separately if specified)',
    ],
    limitations: [
      'Invalid for systems with strong heats of mixing or large differences in molar latent heat',
      'Limited strictly to binary systems; use Fenske-Underwood-Gilliland for multicomponent mixtures',
    ],
    referenceTitle: 'Unit Operations of Chemical Engineering (McCabe, Smith & Harriott)',
    editionAndSection: '7th Edition, Chapter 21 (Distillation)',
    implementationVersion: '1.0.0',
    validationTestCases: ['Benzene-Toluene at 101.325 kPa, zF=0.44, xD=0.974, xB=0.0235, R=3.5'],
  },
  fenske_underwood_gilliland: {
    id: 'fenske_underwood_gilliland',
    equationName: 'Fenske-Underwood-Gilliland (FUG) Multicomponent Shortcut Method',
    expression: 'N_min = ln[(x_LK,D/x_HK,D)(x_HK,B/x_LK,B)] / ln(alpha_LK,avg);  sum(alpha_i * z_i / (alpha_i - theta)) = 1 - q',
    variables: [
      { symbol: 'N_min', description: 'Minimum theoretical stages at total reflux', unit: 'stages' },
      { symbol: 'theta', description: 'Underwood root bounded between alpha_HK and alpha_LK', unit: 'dimensionless' },
      { symbol: 'R_min', description: 'Minimum reflux ratio', unit: 'dimensionless' },
    ],
    applicableConditions: 'Multicomponent zeotropic hydrocarbon and ideal/near-ideal mixtures with constant average relative volatility.',
    assumptions: [
      'Constant molar overflow and geometric mean relative volatility across the column',
      'Non-distributing non-key components in Underwood bounds',
      'Eduljee analytical fit to Gilliland correlation for actual stages',
    ],
    limitations: [
      'Inaccurate for azeotropic or highly non-ideal extractive systems',
      'Provides preliminary shortcut sizing rather than rigorous MESH stage profiles',
    ],
    referenceTitle: "Perry's Chemical Engineers' Handbook & Coulson & Richardson Vol. 6",
    editionAndSection: "Perry's 8th Ed., Section 13; Sinnott & Towler Ch. 11",
    implementationVersion: '1.0.0',
    validationTestCases: ['C3/C4/C5 hydrocarbon depropanizer benchmark'],
  },
  souders_brown_fair: {
    id: 'souders_brown_fair',
    equationName: 'Souders-Brown / Fair Flooding Velocity Correlation',
    expression: 'u_flood = C_sb * sqrt((rho_L - rho_V) / rho_V)',
    variables: [
      { symbol: 'u_flood', description: 'Flooding vapor velocity based on net column cross-section', unit: 'm/s' },
      { symbol: 'C_sb', description: 'Capacity parameter correlated with flow parameter F_LV and tray spacing', unit: 'm/s' },
      { symbol: 'rho_L, rho_V', description: 'Liquid and vapor mass densities', unit: 'kg/m³' },
    ],
    applicableConditions: 'Sieve and valve tray columns at 70–85% approach to flooding.',
    assumptions: [
      'Non-foaming system (derating factor applied if foaming)',
      'Standard 0.45 m to 0.60 m tray spacing and 10% downcomer area',
    ],
    limitations: [
      'Does not substitute for detailed vendor hydraulic tray rating',
    ],
    referenceTitle: "Perry's Chemical Engineers' Handbook / Sinnott & Towler",
    editionAndSection: 'Section 14 (Equipment for Distillation); Ch. 11',
    implementationVersion: '1.0.0',
    validationTestCases: ['Atmospheric benzene-toluene tray column flooding check'],
  },
  kremser_absorption: {
    id: 'kremser_absorption',
    equationName: 'Kremser-Souders-Brown & HTU-NTU Packed Absorber Design',
    expression: 'N_OG = (1 / (1 - 1/A)) * ln[(1 - 1/A)*(y1 - m*x2)/(y2 - m*x2) + 1/A]',
    variables: [
      { symbol: 'A', description: 'Absorption factor L / (m * G)', unit: 'dimensionless' },
      { symbol: 'N_OG', description: 'Number of overall gas-phase transfer units', unit: 'dimensionless' },
      { symbol: 'H_OG', description: 'Height of an overall gas-phase transfer unit', unit: 'm' },
    ],
    applicableConditions: 'Dilute isothermal gas absorption or stripping with linear equilibrium y* = m*x.',
    assumptions: [
      'Constant molar gas and liquid flowrates (dilute solute)',
      'Linear Henry or distribution slope m over operating range',
    ],
    limitations: [
      'Not applicable to concentrated exothermic absorption (e.g. HCl/water) without energy balance',
    ],
    referenceTitle: 'Geankoplis: Transport Processes and Separation Process Principles',
    editionAndSection: '4th Edition, Chapter 10 (Stage and Continuous Gas-Liquid Separation)',
    implementationVersion: '1.0.0',
    validationTestCases: ['Dilute gas absorption benchmark with A=1.4'],
  },
  kern_heat_exchanger: {
    id: 'kern_heat_exchanger',
    equationName: 'LMTD Method with Ft Correction & Kern Shell-and-Tube Sizing',
    expression: 'Q = U_o * A_o * F_t * Delta_T_lm;  1/U_o = 1/h_o + R_fo + (d_o/(2*k_w))*ln(d_o/d_i) + (d_o/d_i)*(R_fi + 1/h_i)',
    variables: [
      { symbol: 'Q', description: 'Heat transfer duty', unit: 'W' },
      { symbol: 'U_o', description: 'Overall dirty heat transfer coefficient based on outside tube area', unit: 'W/(m²·K)' },
      { symbol: 'F_t', description: 'LMTD correction factor for multi-pass shells (Bowman-Mueller-Nagle)', unit: 'dimensionless' },
      { symbol: 'h_i, h_o', description: 'Tube-side and shell-side film coefficients', unit: 'W/(m²·K)' },
    ],
    applicableConditions: 'Steady-state single-phase or isothermal phase-change shell-and-tube exchangers (TEMA E shell).',
    assumptions: [
      'Constant fluid physical properties evaluated at mean bulk temperature',
      'No phase change inside single-phase rating zones',
      '25% segmental baffle cut with Kern clearance assumptions',
    ],
    limitations: [
      'Kern method is preliminary sizing; Bell-Delaware method gives higher shell-side accuracy for bypass/leakage streams',
      'Mechanical thickness, flange rating, and vibration checks per TEMA/ASME Sec VIII are outside thermal scope',
    ],
    referenceTitle: 'Process Heat Transfer (D.Q. Kern) & TEMA Standards',
    editionAndSection: 'Kern Ch. 7; Sinnott & Towler Ch. 12',
    implementationVersion: '1.0.0',
    validationTestCases: ['1-2 shell-and-tube oil cooler water/organic thermal rating'],
  },
  fogler_reactors: {
    id: 'fogler_reactors',
    equationName: 'Ideal Chemical Reactor Mole & Energy Balances (Batch, CSTR, PFR)',
    expression: 'V_CSTR = (F_A0 * X) / (-r_A(X));  dX/dV_PFR = (-r_A) / F_A0;  -r_A = k0 * exp(-Ea/(R*T)) * C_A^n * C_B^m',
    variables: [
      { symbol: 'V', description: 'Reactor active fluid volume', unit: 'm³' },
      { symbol: 'X', description: 'Fractional conversion of limiting reactant A', unit: 'dimensionless' },
      { symbol: 'k0, Ea', description: 'Arrhenius pre-exponential factor and activation energy', unit: 'varies / J/mol' },
    ],
    applicableConditions: 'Ideal perfectly mixed (CSTR/Batch) or plug-flow (PFR) incompressible/constant-pressure reacting systems.',
    assumptions: [
      'Constant fluid density for liquid-phase systems (epsilon = 0)',
      'Power-law rate expression supplied by verified kinetics or user input',
      'Perfect radial uniformity in PFR and perfect macromixing in CSTR',
    ],
    limitations: [
      'Does not account for axial dispersion, catalyst pore diffusion limitations, or residence time distribution non-idealities',
    ],
    referenceTitle: 'Elements of Chemical Reaction Engineering (H. Scott Fogler)',
    editionAndSection: '5th Edition, Chapters 2, 4, and 11',
    implementationVersion: '1.0.0',
    validationTestCases: ['First-order isothermal CSTR vs PFR conversion benchmark'],
  },
  darcy_weisbach_pump: {
    id: 'darcy_weisbach_pump',
    equationName: 'Darcy-Weisbach Friction Loss, Colebrook-White & Pump NPSHa',
    expression: 'h_f = f * (L/D) * (v^2 / (2g)) + sum(K)*(v^2 / (2g));  1/sqrt(f) = -2*log10(eps/(3.7*D) + 2.51/(Re*sqrt(f)))',
    variables: [
      { symbol: 'f', description: 'Darcy friction factor', unit: 'dimensionless' },
      { symbol: 'Re', description: 'Reynolds number (rho * v * D / mu)', unit: 'dimensionless' },
      { symbol: 'NPSHa', description: 'Net Positive Suction Head available at pump centerline', unit: 'm' },
    ],
    applicableConditions: 'Incompressible Newtonian single-phase steady pipe flow (full pipe).',
    assumptions: [
      'Steady-state Newtonian fluid with constant density and viscosity',
      'Rigid circular conduit with uniform absolute roughness',
    ],
    limitations: [
      'Not valid for two-phase flashing flow, slurries, or non-Newtonian power-law fluids',
    ],
    referenceTitle: "Perry's Chemical Engineers' Handbook & Crane Technical Paper No. 410",
    editionAndSection: "Perry's 8th Ed., Section 6 (Fluid and Particle Dynamics)",
    implementationVersion: '1.0.0',
    validationTestCases: ['Turbulent water pipeline Colebrook-White & NPSHa calculation'],
  },
  api_520_relief_and_gaussian: {
    id: 'api_520_relief_and_gaussian',
    equationName: 'API 520 Preliminary Relief Orifice Sizing & Pasquill-Gifford Gaussian Dispersion',
    expression: 'A_orifice = W / (C * K_d * P1 * K_b * K_c * sqrt(M / (T * Z)))',
    variables: [
      { symbol: 'W', description: 'Required mass relief rate', unit: 'kg/h' },
      { symbol: 'P1', description: 'Upstream relieving pressure (set * 1.10 + Patm)', unit: 'kPa abs' },
      { symbol: 'C(x,y,z)', description: 'Downwind gas plume concentration', unit: 'kg/m³' },
    ],
    applicableConditions: 'Preliminary screening only for critical vapor discharge and steady-state neutral-buoyancy downwind dispersion.',
    assumptions: [
      'Critical (choked) ideal/real-gas nozzle flow for API 520 screening',
      'Flat open terrain, steady wind, continuous point source for Gaussian plume',
    ],
    limitations: [
      'PRELIMINARY SCREENING ONLY: Does not constitute a certified ASME/API relief design or regulatory dispersion model',
      'Gaussian plume is invalid for dense-gas slumping (e.g. cold chlorine/ammonia) or complex building wakes',
    ],
    referenceTitle: 'API Standard 520 Part I & Crowl & Louvar Chemical Process Safety',
    editionAndSection: 'Crowl & Louvar 3rd Ed., Ch. 5 & Ch. 9',
    implementationVersion: '1.0.0',
    validationTestCases: ['Critical vapor relief screening orifice area & stability Class D plume'],
  },
};
