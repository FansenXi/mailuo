import type {LiveInputReceipt} from '../../live-input-coordinator';

export type Point = {x: number; y: number};
export type ViewEdit =
  | {input: LiveInputReceipt<string>; cancel: boolean; onApplied?: () => void}
  | {input?: never; viewId: string; operations: unknown[]};
