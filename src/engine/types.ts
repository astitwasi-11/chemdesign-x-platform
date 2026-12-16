/**
 * Shared engineering data structures for CHEMDESIGN X.
 * All calculation engines operate strictly on SI base units internally
 * and return full traceability: intermediate steps, equations, assumptions,
 * limitations, warnings, and references.
 */

export type ModuleId =
  | 'separation'
  | 'heat_transfer'
  | 'reactor'
  | 'fluid_flow'
  | 'simulation'
  | 'safety';

export type DesignMaturityLevel = 'preliminary' | 'conceptual_sizing';

export type CalculationStatus =
  | 'idle'
  | 'running'
  | 'converged'
  | 'warning'
  | 'failed';

export interface IntermediateStep {
  id: string;
  label: string;
  equation: string;
  substitution: string;
  value: number;
  unit: string;
  notes?: string;
}

export interface EngineeringReference {
  id: string;
  equationName: string;
  expression: string;
  variables: Array<{ symbol: string; description: string; unit: string }>;
  applicableConditions: string;
  assumptions: string[];
  limitations: string[];
  referenceTitle: string;
  editionAndSection: string;
  implementationVersion: string;
  validationTestCases: string[];
}

export interface CalculationEnvelope<TOutputs, TSeries = unknown> {
  moduleId: ModuleId;
  subMethod: string;
  status: CalculationStatus;
  designLevel: DesignMaturityLevel;
  timestamp: string;
  inputsSI: Record<string, number | string | boolean | unknown>;
  outputs: TOutputs;
  intermediateSteps: IntermediateStep[];
  series?: TSeries;
  assumptions: string[];
  limitations: string[];
  warnings: string[];
  errors: string[];
  referenceIds: string[];
  convergence?: {
    converged: boolean;
    iterations: number;
    tolerance: number;
    residual: number;
  };
}

export interface ProjectEquipmentItem {
  id: string;
  tag: string;
  name: string;
  moduleId: ModuleId;
  subType: string;
  updatedAt: string;
  summary: string;
  lastCalculation?: CalculationEnvelope<Record<string, unknown>, unknown>;
}

export interface ProjectStreamItem {
  id: string;
  name: string;
  temperatureK: number;
  pressurePa: number;
  molarFlowMolS: number;
  massFlowKgS: number;
  vaporFraction: number;
  composition: Record<string, number>;
}

export interface ProjectRevision {
  id: string;
  timestamp: string;
  author: string;
  summary: string;
}

export interface EngineeringProject {
  id: string;
  name: string;
  description: string;
  processFluidSystem: string;
  createdAt: string;
  updatedAt: string;
  validationStatus: 'validated' | 'needs_review' | 'draft';
  equipment: ProjectEquipmentItem[];
  streams: ProjectStreamItem[];
  calculationHistory: Array<{
    id: string;
    moduleId: ModuleId;
    title: string;
    timestamp: string;
    status: CalculationStatus;
    summary: string;
    envelope: CalculationEnvelope<Record<string, unknown>, unknown>;
  }>;
  designAssumptions: string[];
  references: string[];
  revisions: ProjectRevision[];
}
