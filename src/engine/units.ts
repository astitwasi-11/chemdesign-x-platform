/**
 * Shared Dimensional Analysis and SI Unit Conversion Engine for CHEMDESIGN X.
 * Enforces strict dimensional compatibility and explicit distinction between
 * absolute temperatures and temperature differences.
 */

export type PhysicalQuantity =
  | 'length'
  | 'area'
  | 'volume'
  | 'mass'
  | 'time'
  | 'temperature_abs'
  | 'temperature_diff'
  | 'pressure'
  | 'mass_flow'
  | 'volumetric_flow'
  | 'molar_flow'
  | 'density'
  | 'viscosity'
  | 'thermal_conductivity'
  | 'heat_capacity_mass'
  | 'heat_capacity_molar'
  | 'energy'
  | 'molar_energy'
  | 'power'
  | 'concentration'
  | 'heat_transfer_coeff'
  | 'velocity'
  | 'fouling_resistance';

export interface UnitDefinition {
  symbol: string;
  label: string;
  quantity: PhysicalQuantity;
  /** Convert value in this unit to SI base unit */
  toSI: (value: number) => number;
  /** Convert value from SI base unit to this unit */
  fromSI: (siValue: number) => number;
}

const linear = (
  symbol: string,
  label: string,
  quantity: PhysicalQuantity,
  factorToSI: number
): UnitDefinition => ({
  symbol,
  label,
  quantity,
  toSI: (v: number) => v * factorToSI,
  fromSI: (si: number) => si / factorToSI,
});

export const UNIT_REGISTRY: Record<string, UnitDefinition> = {
  // Length (SI: m)
  m: linear('m', 'Meters', 'length', 1),
  cm: linear('cm', 'Centimeters', 'length', 0.01),
  mm: linear('mm', 'Millimeters', 'length', 0.001),
  km: linear('km', 'Kilometers', 'length', 1000),
  in: linear('in', 'Inches', 'length', 0.0254),
  ft: linear('ft', 'Feet', 'length', 0.3048),

  // Area (SI: m^2)
  m2: linear('m²', 'Square meters', 'area', 1),
  cm2: linear('cm²', 'Square centimeters', 'area', 1e-4),
  ft2: linear('ft²', 'Square feet', 'area', 0.09290304),

  // Volume (SI: m^3)
  m3: linear('m³', 'Cubic meters', 'volume', 1),
  L: linear('L', 'Liters', 'volume', 0.001),
  ft3: linear('ft³', 'Cubic feet', 'volume', 0.028316846592),
  gal: linear('gal', 'US Gallons', 'volume', 0.003785411784),

  // Mass (SI: kg)
  kg: linear('kg', 'Kilograms', 'mass', 1),
  g: linear('g', 'Grams', 'mass', 0.001),
  t: linear('t', 'Metric tonnes', 'mass', 1000),
  lb: linear('lb', 'Pounds mass', 'mass', 0.45359237),

  // Time (SI: s)
  s: linear('s', 'Seconds', 'time', 1),
  min: linear('min', 'Minutes', 'time', 60),
  h: linear('h', 'Hours', 'time', 3600),
  day: linear('d', 'Days', 'time', 86400),

  // Absolute Temperature (SI: K)
  K: {
    symbol: 'K',
    label: 'Kelvin',
    quantity: 'temperature_abs',
    toSI: (v) => v,
    fromSI: (si) => si,
  },
  C: {
    symbol: '°C',
    label: 'Degrees Celsius',
    quantity: 'temperature_abs',
    toSI: (v) => v + 273.15,
    fromSI: (si) => si - 273.15,
  },
  F: {
    symbol: '°F',
    label: 'Degrees Fahrenheit',
    quantity: 'temperature_abs',
    toSI: (v) => (v - 32) * (5 / 9) + 273.15,
    fromSI: (si) => (si - 273.15) * (9 / 5) + 32,
  },
  R: {
    symbol: '°R',
    label: 'Rankine',
    quantity: 'temperature_abs',
    toSI: (v) => v * (5 / 9),
    fromSI: (si) => si * (9 / 5),
  },

  // Temperature Difference (SI: ΔK)
  dK: linear('ΔK', 'Kelvin difference', 'temperature_diff', 1),
  dC: linear('Δ°C', 'Celsius difference', 'temperature_diff', 1),
  dF: linear('Δ°F', 'Fahrenheit difference', 'temperature_diff', 5 / 9),
  dR: linear('Δ°R', 'Rankine difference', 'temperature_diff', 5 / 9),

  // Pressure (SI: Pa)
  Pa: linear('Pa', 'Pascals', 'pressure', 1),
  kPa: linear('kPa', 'Kilopascals', 'pressure', 1000),
  MPa: linear('MPa', 'Megapascals', 'pressure', 1e6),
  bar: linear('bar', 'Bar', 'pressure', 1e5),
  atm: linear('atm', 'Standard atmosphere', 'pressure', 101325),
  psi: linear('psi', 'Pounds per sq. inch', 'pressure', 6894.757293168),
  mmHg: linear('mmHg', 'Millimeters of mercury', 'pressure', 101325 / 760),

  // Mass Flow (SI: kg/s)
  'kg/s': linear('kg/s', 'Kilograms per second', 'mass_flow', 1),
  'kg/h': linear('kg/h', 'Kilograms per hour', 'mass_flow', 1 / 3600),
  't/h': linear('t/h', 'Tonnes per hour', 'mass_flow', 1000 / 3600),
  'lb/h': linear('lb/h', 'Pounds per hour', 'mass_flow', 0.45359237 / 3600),

  // Volumetric Flow (SI: m^3/s)
  'm3/s': linear('m³/s', 'Cubic meters per second', 'volumetric_flow', 1),
  'm3/h': linear('m³/h', 'Cubic meters per hour', 'volumetric_flow', 1 / 3600),
  'L/s': linear('L/s', 'Liters per second', 'volumetric_flow', 0.001),
  'L/min': linear('L/min', 'Liters per minute', 'volumetric_flow', 0.001 / 60),
  gpm: linear('gpm', 'US Gallons per minute', 'volumetric_flow', 0.003785411784 / 60),

  // Molar Flow (SI: mol/s)
  'mol/s': linear('mol/s', 'Moles per second', 'molar_flow', 1),
  'kmol/s': linear('kmol/s', 'Kilomoles per second', 'molar_flow', 1000),
  'kmol/h': linear('kmol/h', 'Kilomoles per hour', 'molar_flow', 1000 / 3600),
  'lbmol/h': linear('lbmol/h', 'Pound-moles per hour', 'molar_flow', 453.59237 / 3600),

  // Density (SI: kg/m^3)
  'kg/m3': linear('kg/m³', 'Kilograms per cubic meter', 'density', 1),
  'g/cm3': linear('g/cm³', 'Grams per cubic centimeter', 'density', 1000),
  'lb/ft3': linear('lb/ft³', 'Pounds per cubic foot', 'density', 16.01846337396),

  // Dynamic Viscosity (SI: Pa·s)
  'Pa.s': linear('Pa·s', 'Pascal-seconds', 'viscosity', 1),
  cP: linear('cP', 'Centipoise', 'viscosity', 0.001),
  'mPa.s': linear('mPa·s', 'Millipascal-seconds', 'viscosity', 0.001),
  'lb/(ft.s)': linear('lb/(ft·s)', 'Pound per foot-second', 'viscosity', 1.48816394),

  // Thermal Conductivity (SI: W/(m·K))
  'W/(m.K)': linear('W/(m·K)', 'Watts per meter-kelvin', 'thermal_conductivity', 1),
  'BTU/(h.ft.F)': linear('BTU/(h·ft·°F)', 'BTU per hour-ft-°F', 'thermal_conductivity', 1.730734666),

  // Specific Heat Capacity (SI: J/(kg·K))
  'J/(kg.K)': linear('J/(kg·K)', 'Joules per kg-kelvin', 'heat_capacity_mass', 1),
  'kJ/(kg.K)': linear('kJ/(kg·K)', 'Kilojoules per kg-kelvin', 'heat_capacity_mass', 1000),
  'BTU/(lb.F)': linear('BTU/(lb·°F)', 'BTU per lb-°F', 'heat_capacity_mass', 4186.8),

  // Molar Heat Capacity (SI: J/(mol·K))
  'J/(mol.K)': linear('J/(mol·K)', 'Joules per mol-kelvin', 'heat_capacity_molar', 1),
  'kJ/(kmol.K)': linear('kJ/(kmol·K)', 'Kilojoules per kmol-kelvin', 'heat_capacity_molar', 1),

  // Energy (SI: J)
  J: linear('J', 'Joules', 'energy', 1),
  kJ: linear('kJ', 'Kilojoules', 'energy', 1000),
  MJ: linear('MJ', 'Megajoules', 'energy', 1e6),
  kWh: linear('kWh', 'Kilowatt-hours', 'energy', 3.6e6),
  BTU: linear('BTU', 'British Thermal Units', 'energy', 1055.05585262),

  // Molar Energy (SI: J/mol)
  'J/mol': linear('J/mol', 'Joules per mole', 'molar_energy', 1),
  'kJ/mol': linear('kJ/mol', 'Kilojoules per mole', 'molar_energy', 1000),
  'kcal/mol': linear('kcal/mol', 'Kilocalories per mole', 'molar_energy', 4184),

  // Power / Heat Duty (SI: W)
  W: linear('W', 'Watts', 'power', 1),
  kW: linear('kW', 'Kilowatts', 'power', 1000),
  MW: linear('MW', 'Megawatts', 'power', 1e6),
  hp: linear('hp', 'Mechanical horsepower', 'power', 745.69987158),
  'BTU/h': linear('BTU/h', 'BTU per hour', 'power', 1055.05585262 / 3600),

  // Concentration (SI: mol/m^3)
  'mol/m3': linear('mol/m³', 'Moles per cubic meter', 'concentration', 1),
  'mol/L': linear('mol/L', 'Moles per liter (Molarity)', 'concentration', 1000),
  'kmol/m3': linear('kmol/m³', 'Kilomoles per cubic meter', 'concentration', 1000),

  // Overall Heat Transfer Coefficient (SI: W/(m^2·K))
  'W/(m2.K)': linear('W/(m²·K)', 'Watts per m²-kelvin', 'heat_transfer_coeff', 1),
  'kW/(m2.K)': linear('kW/(m²·K)', 'Kilowatts per m²-kelvin', 'heat_transfer_coeff', 1000),
  'BTU/(h.ft2.F)': linear('BTU/(h·ft²·°F)', 'BTU per hr-ft²-°F', 'heat_transfer_coeff', 5.678263341),

  // Velocity (SI: m/s)
  'm/s': linear('m/s', 'Meters per second', 'velocity', 1),
  'ft/s': linear('ft/s', 'Feet per second', 'velocity', 0.3048),

  // Fouling Resistance (SI: m^2·K/W)
  'm2.K/W': linear('m²·K/W', 'Square meter-kelvin per Watt', 'fouling_resistance', 1),
  'h.ft2.F/BTU': linear('h·ft²·°F/BTU', 'Hour-ft²-°F per BTU', 'fouling_resistance', 1 / 5.678263341),
};

export const SI_BASE_UNIT: Record<PhysicalQuantity, string> = {
  length: 'm',
  area: 'm2',
  volume: 'm3',
  mass: 'kg',
  time: 's',
  temperature_abs: 'K',
  temperature_diff: 'dK',
  pressure: 'Pa',
  mass_flow: 'kg/s',
  volumetric_flow: 'm3/s',
  molar_flow: 'mol/s',
  density: 'kg/m3',
  viscosity: 'Pa.s',
  thermal_conductivity: 'W/(m.K)',
  heat_capacity_mass: 'J/(kg.K)',
  heat_capacity_molar: 'J/(mol.K)',
  energy: 'J',
  molar_energy: 'J/mol',
  power: 'W',
  concentration: 'mol/m3',
  heat_transfer_coeff: 'W/(m2.K)',
  velocity: 'm/s',
  fouling_resistance: 'm2.K/W',
};

export function getUnitsForQuantity(quantity: PhysicalQuantity): Array<{ key: string; def: UnitDefinition }> {
  return Object.entries(UNIT_REGISTRY)
    .filter(([, def]) => def.quantity === quantity)
    .map(([key, def]) => ({ key, def }));
}

export function convertUnit(value: number, fromUnitKey: string, toUnitKey: string): number {
  if (!Number.isFinite(value)) {
    throw new Error(`Invalid numeric value (${value}) provided for unit conversion.`);
  }
  const fromDef = UNIT_REGISTRY[fromUnitKey];
  const toDef = UNIT_REGISTRY[toUnitKey];
  if (!fromDef) {
    throw new Error(`Unknown source unit: "${fromUnitKey}".`);
  }
  if (!toDef) {
    throw new Error(`Unknown target unit: "${toUnitKey}".`);
  }
  if (fromDef.quantity !== toDef.quantity) {
    throw new Error(
      `Dimensionally incompatible conversion rejected: cannot convert "${fromUnitKey}" (${fromDef.quantity}) to "${toUnitKey}" (${toDef.quantity}).`
    );
  }
  const siValue = fromDef.toSI(value);
  if (fromDef.quantity === 'temperature_abs' && siValue < 0) {
    throw new Error(`Physical bound violation: absolute temperature cannot be below 0 K (got ${siValue.toFixed(2)} K).`);
  }
  return toDef.fromSI(siValue);
}

export function toSI(value: number, unitKey: string, expectedQuantity?: PhysicalQuantity): number {
  if (!Number.isFinite(value)) {
    throw new Error(`Invalid numeric input (${value}) for unit "${unitKey}".`);
  }
  const def = UNIT_REGISTRY[unitKey];
  if (!def) {
    throw new Error(`Unknown unit "${unitKey}".`);
  }
  if (expectedQuantity && def.quantity !== expectedQuantity) {
    throw new Error(
      `Dimensional mismatch: expected quantity "${expectedQuantity}", received unit "${unitKey}" (${def.quantity}).`
    );
  }
  const si = def.toSI(value);
  if (def.quantity === 'temperature_abs' && si < 0) {
    throw new Error(`Absolute temperature cannot be below 0 K (got ${si.toFixed(2)} K).`);
  }
  return si;
}

export function fromSI(siValue: number, unitKey: string): number {
  const def = UNIT_REGISTRY[unitKey];
  if (!def) {
    throw new Error(`Unknown unit "${unitKey}".`);
  }
  return def.fromSI(siValue);
}
