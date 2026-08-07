// step-types.ts — re-export shared constants to keep single source of truth
export { STEP_TYPES } from 'edge-mcp-shared';
export type StepTypeConst =
  (typeof import('edge-mcp-shared'))['STEP_TYPES'][keyof (typeof import('edge-mcp-shared'))['STEP_TYPES']];
