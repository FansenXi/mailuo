import type {LiveInputReceipt} from '../../live-input-coordinator';
import {readAuthoredDisplay} from '../../../../../packages/view-engine/src/index.js';
import type {WorkbenchState} from '../useWorkbenchState';
import type {Workspace} from '../../workspace';
import type {RecoveredEdit} from '../drafts/recovery-contracts';
import type {Recovery, SearchBatchGroup} from '../../edit-request';

type Inputs = Pick<WorkbenchState, 'feedback' | 'live' | 'selection' | 'searchForm' | 'transitions'>;

export function createBatchRecovery({
  feedback: {setNotice},
  live: {liveInputs},
  selection: {replaceSelection},
  searchForm: {
    currentSearch,
    activeBatchRef,
    searchBatchGroup,
    recoveredBatchGroup,
    batchGroups,
    setSearchPicked,
    setSearch,
    setBatchFieldKeys,
    setActiveBatch,
    setBatchFieldRaw,
  },
  transitions: {setMode},
}: Inputs) {
  function accept(batch: Recovery['batch'], refreshed: RecoveredEdit) {
    if (batch) {
      searchBatchGroup.current = undefined;
      if (refreshed.outcome === 'committed' && batch.input) liveInputs.settle(batch.input, 'applied');
      if (refreshed.outcome === 'committed' && refreshed.focusContinues) batch.group.committed = true;
      else {
        batch.group.bases = undefined;
        batch.group.committed = false;
      }
      recoveredBatchGroup.current = batch.group;
    }
  }
  function restoreSelection(ws: Workspace, group: Pick<SearchBatchGroup, 'selection'> | undefined) {
    if (!group) {
      setNotice('原批量选择暂不可恢复，请保留输入并重新选择具体显示。');
      return false;
    }
    const config = readAuthoredDisplay(ws.view);
    const recordsByDisplay = new Map(config?.nodeDisplays.map((node) => [node.id, node.entityId]));
    if (
      !config ||
      group.selection.some((item) => !item.nodeDisplayId || recordsByDisplay.get(item.nodeDisplayId) !== item.recordId)
    ) {
      setNotice('原批量选择已变化，请保留输入并重新选择。');
      return false;
    }
    const selection = structuredClone(group.selection);
    replaceSelection(selection);
    setSearchPicked(selection.flatMap((item) => (item.renderId ? [item.renderId] : [])));
    setMode('explore');

    return true;
  }
  function open(ws: Workspace, input: LiveInputReceipt) {
    const batch = batchGroups.current.get(input.groupId);
    if (!restoreSelection(ws, batch) || !batch) return;
    setSearch(batch.query);
    setBatchFieldKeys(batch.options.map((item) => item.key));
    setActiveBatch(batch);
    setBatchFieldRaw(String(input.value));
  }
  function discard(input: LiveInputReceipt) {
    batchGroups.current.delete(input.groupId);
    if (activeBatchRef.current?.id === input.groupId) setActiveBatch(undefined);
  }
  function current() {
    return {query: currentSearch.current, options: activeBatchRef.current?.options};
  }
  return {current, accept, open, discard, restoreSelection};
}

export type BatchRecovery = ReturnType<typeof createBatchRecovery>;
