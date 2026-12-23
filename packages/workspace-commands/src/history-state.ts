import type {HistoryAction} from './history-contract.js';
import type {CitationPreservingCopyHistory} from './copy-citation-transaction.js';
import {sameValue} from './value-equality.js';

export type Workspace = Record<string, unknown>;
export interface Entry {
  action: Extract<HistoryAction, {kind: 'edit' | 'copy-selection' | 'restore-checkpoint'}>;
  before: Workspace;
  after: Workspace;
  copyHistory?: CitationPreservingCopyHistory;
  displacedFuture?: Entry[];
}
export interface StoredReceipt {
  requestId: string;
  requestDigest: string;
  committedRevision: number;
}
export interface State {
  workspaceId: string;
  revision: number;
  workspace: Workspace;
  past: Entry[];
  future: Entry[];
  receipts: StoredReceipt[];
  untrustedRequestIds?: string[];
  activeGroupId?: string;
  activeGroupOwner?: string;
}
export const object = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
export const nonempty = (value: unknown): value is string => typeof value === 'string' && !!value.trim();
export const safeRevision = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) >= 0;
export const sha256Pattern = /^[a-f0-9]{64}$/;

// This project preference is not a content edit. A history entry keeps its
// original snapshots and receipt, while undo/redo retain the current choice.
function withoutSchemaReminder(workspace: Workspace): Workspace {
  const preference = workspace.mailuoEditorPreferences;
  if (
    !object(preference) ||
    preference.format !== 'mailuo-editor-preferences' ||
    preference.version !== 1 ||
    typeof preference.schemaDropReminderDisabled !== 'boolean'
  )
    return workspace;
  const result = {...workspace},
    rest = {...preference};
  delete rest.schemaDropReminderDisabled;
  if (Object.keys(rest).length === 2) delete result.mailuoEditorPreferences;
  else result.mailuoEditorPreferences = rest;
  return result;
}
export function sameHistoryWorkspace(a: Workspace, b: Workspace): boolean {
  return a === b || sameValue(withoutSchemaReminder(a), withoutSchemaReminder(b));
}
export function retainSchemaReminder(target: Workspace, current: Workspace): Workspace {
  const existing = current.mailuoEditorPreferences,
    prior = target.mailuoEditorPreferences;
  if (existing === undefined && prior === undefined) return target;
  const recognized = (value: unknown) =>
    object(value) && value.format === 'mailuo-editor-preferences' && value.version === 1;
  if (existing !== undefined && !recognized(existing)) {
    if (!sameValue(existing, prior)) throw Error('项目提醒设置包含无法识别的数据，无法安全撤销或重做');
    return target;
  }
  if (prior !== undefined && !recognized(prior)) throw Error('项目提醒设置包含无法识别的数据，无法安全撤销或重做');
  const value = object(existing) ? existing.schemaDropReminderDisabled : undefined;
  if (value !== undefined && typeof value !== 'boolean') throw Error('项目提醒设置无效，无法安全撤销或重做');
  const restored: Record<string, unknown> = object(prior) ? {...prior} : {format: 'mailuo-editor-preferences', version: 1};
  if (value === undefined) delete restored.schemaDropReminderDisabled;
  else restored.schemaDropReminderDisabled = value;
  // The validation proof belongs to this exact frozen snapshot. Replacing
  // its root for an unchanged reminder discards that proof for the next edit.
  if (Object.keys(restored).length > 2) {
    if (object(prior) && prior.schemaDropReminderDisabled === value) return target;
    return {...target, mailuoEditorPreferences: restored};
  }
  if (prior === undefined) return target;
  const result = {...target};
  delete result.mailuoEditorPreferences;
  return result;
}
const actionKeys = {
  edit: ['kind', 'operations', 'groupId', 'cancelGroup'],
  'copy-selection': ['kind', 'plan'],
  'restore-checkpoint': ['kind', 'checkpointId', 'checkpointDigest'],
  undo: ['kind'],
  redo: ['kind'],
};
export function validateAction(value: unknown): asserts value is HistoryAction {
  if (!object(value) || typeof value.kind !== 'string' || !Object.hasOwn(actionKeys, value.kind))
    throw Error('invalid history request action');
  const allowed = actionKeys[value.kind as keyof typeof actionKeys];
  for (const key in value) {
    if (Object.hasOwn(value, key) && !allowed.includes(key)) throw Error('invalid history request action');
  }
  if (
    (value.kind === 'edit' &&
      (!Array.isArray(value.operations) ||
        (value.groupId !== undefined && !nonempty(value.groupId)) ||
        (value.cancelGroup !== undefined &&
          (value.cancelGroup !== true || !nonempty(value.groupId) || value.operations.length !== 0)))) ||
    (value.kind === 'copy-selection' && !object(value.plan)) ||
    (value.kind === 'restore-checkpoint' &&
      (!nonempty(value.checkpointId) ||
        typeof value.checkpointDigest !== 'string' ||
        !sha256Pattern.test(value.checkpointDigest)))
  )
    throw Error('invalid history request action');
}

/** Imported sessions and local successors must satisfy the same structural
 * rules. Only the receipt index knows if an immutable prefix can be reused. */
export function validateState(
  value: unknown,
  validateReceipts: (state: State, previous?: StoredReceipt[]) => void,
  previous?: StoredReceipt[],
): asserts value is State {
  if (
    !object(value) ||
    !nonempty(value.workspaceId) ||
    !safeRevision(value.revision) ||
    !object(value.workspace) ||
    !Array.isArray(value.past) ||
    !Array.isArray(value.future) ||
    !Array.isArray(value.receipts)
  )
    throw Error('invalid history session');
  const state = value as unknown as State;
  if (state.receipts.length !== state.revision) throw Error('invalid history session receipts');
  validateReceipts(state, previous);
  if ((state.activeGroupId === undefined) !== (state.activeGroupOwner === undefined))
    throw Error('invalid active history group owner');
  if (
    state.activeGroupId !== undefined &&
    (!nonempty(state.activeGroupId) ||
      !nonempty(state.activeGroupOwner) ||
      state.future.length !== 0 ||
      state.past.at(-1)?.action.kind !== 'edit' ||
      (state.past.at(-1)?.action as {groupId?: string}).groupId !== state.activeGroupId)
  )
    throw Error('invalid active history group');
  function validateEntry(entry: Entry, depth = 0) {
    if (depth > 100) throw Error('invalid nested history entry');
    if (
      !object(entry) ||
      !object(entry.before) ||
      !object(entry.after) ||
      entry.before.id !== state.workspace.id ||
      entry.after.id !== state.workspace.id
    )
      throw Error('invalid history entry or workspace identity');
    validateAction(entry.action);
    if (entry.action.kind !== 'edit' && entry.action.kind !== 'copy-selection' && entry.action.kind !== 'restore-checkpoint')
      throw Error('invalid history entry action');
    if (entry.action.kind === 'edit' && entry.action.cancelGroup) throw Error('invalid grouped history entry');
    if (entry.action.kind === 'copy-selection' && !object(entry.copyHistory)) throw Error('invalid copy history entry');
    if (entry.displacedFuture !== undefined) {
      if (entry.action.kind !== 'edit' || !entry.action.groupId || !Array.isArray(entry.displacedFuture))
        throw Error('invalid grouped history future');
      let cursor = entry.before;
      for (let i = entry.displacedFuture.length - 1; i >= 0; i--) {
        const future = entry.displacedFuture[i]!;
        validateEntry(future, depth + 1);
        if (!sameHistoryWorkspace(cursor, future.before)) throw Error('invalid grouped history future baseline');
        cursor = future.after;
      }
    }
  }
  for (let i = 0; i < state.past.length; i++) validateEntry(state.past[i]!);
  for (let i = 0; i < state.future.length; i++) validateEntry(state.future[i]!);
  let cursor: Workspace | undefined;
  for (let i = 0; i < state.past.length; i++) {
    const entry = state.past[i]!;
    if (cursor && !sameHistoryWorkspace(cursor, entry.before)) throw Error('history entries are not contiguous');
    cursor = entry.after;
  }
  if (cursor && !sameHistoryWorkspace(cursor, state.workspace)) throw Error('history baseline changed');
  cursor = state.workspace;
  for (let i = state.future.length - 1; i >= 0; i--) {
    const entry = state.future[i]!;
    if (!sameHistoryWorkspace(cursor, entry.before)) throw Error('redo history baseline changed');
    cursor = entry.after;
  }
}
