import {useLiveEdits} from '../../useLiveEdits';
import {useRef} from 'react';
import type {Workspace} from '../../workspace';
import type {LiveInputReceipt} from '../../live-input-coordinator';
import type {Session} from '../project/useSessionState';
import type {Dock} from '../panels/useDockState';

export function useLiveState({session, dock}: {session: Session; dock: Dock}) {
  const {draftSession} = session;
  const {composingInput} = dock;
  const edits = useLiveEdits();
  const {
    liveInputs,
    invalidSearchBatchValues,
    batchPositionDrafts,
    pinInputs,
    invalidRecordValues,
    invalidRelationValues,
    invalidSourceValues,
    invalidLayerNames,
    contextInputs,
    canvasInputs,
    invalidPositionValues,
    livePending,
    livePendingRef,
    liveQueue,
    liveFailures,
    liveInputRevision,
    refreshLiveInputs,
    scheduleInput,
    trackResume,
    trackPublication,
  } = edits;
  const inputResume = useRef<
    {session: string; workspace: Workspace; original?: LiveInputReceipt; outcome: 'committed' | 'not-committed'} | undefined
  >(undefined);
  const pendingInputs = liveInputs.pending(draftSession);
  const recoveredLiveDraft = pendingInputs.length > 0;
  // A scheduled input keeps the workspace dirty while the queue processes it.
  // Opening recovery controls on every keystroke would shift the entire editor.
  const pendingBannerItems = pendingInputs.filter(
    (item) => item.target.kind !== 'canvas' && !liveInputs.advancing(item, composingInput.current),
  );
  const hasBatchPositionDraft = pendingInputs.some((input) => input.target.kind === 'batch-position');

  return {
    edits, liveInputs, invalidSearchBatchValues, batchPositionDrafts, pinInputs, invalidRecordValues,
    invalidRelationValues, invalidSourceValues, invalidLayerNames, contextInputs, canvasInputs,
    invalidPositionValues, livePending, livePendingRef, liveQueue, liveFailures, liveInputRevision,
    refreshLiveInputs, scheduleInput, trackResume, trackPublication, inputResume, recoveredLiveDraft,
    pendingBannerItems, hasBatchPositionDraft
  };
}
