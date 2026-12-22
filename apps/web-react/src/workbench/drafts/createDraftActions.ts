import {type CanvasCreateDraft} from '../../CanvasCreationSession';
import type {Drafts} from './useDraftsState';
import type {History} from '../project/useHistory';
import type {Creation} from '../canvas/useCreationState';
import type {Records} from '../records/useRecordsState';

type Inputs = {
  drafts: Drafts; history: History; creation: Creation; records: Records;
};

export function createDraftActions({
  drafts: {touchEditorDraft, editorDraftDirtyBaseRef, syncEditorDraftDirty, setEditorDraftDirty},
  history: {historyOutcome, recovery},
  creation: {canvasCreateDraftRef, setCanvasCreateConfirmed, setCanvasCreateDraftValue},
  records: {recordDraftTarget, setValues},
}: Inputs){
  function clearEditorDraft(){touchEditorDraft();editorDraftDirtyBaseRef.current=false;syncEditorDraftDirty();setEditorDraftDirty(false);if(!historyOutcome)recovery.current.draft=undefined;}
  function setCanvasCreateDraft(value:CanvasCreateDraft|undefined){
    if(!value){if(recovery.current.draft?.canvasDraft===canvasCreateDraftRef.current)recovery.current.draft=undefined;setCanvasCreateConfirmed(false);}
    if(canvasCreateDraftRef.current!==value){canvasCreateDraftRef.current=value;touchEditorDraft();}
    setCanvasCreateDraftValue(value);
  }
  function changeRecordValues(next:Record<string,string>){
    const baseline=recordDraftTarget?.values??{};
    const changed=[...new Set([...Object.keys(baseline),...Object.keys(next)])].some(key=>(baseline[key]??'')!==(next[key]??''));
    setValues(next);touchEditorDraft();editorDraftDirtyBaseRef.current=changed;syncEditorDraftDirty();setEditorDraftDirty(changed);
  }

  return {clearEditorDraft, setCanvasCreateDraft, changeRecordValues};
}

export type DraftActions = ReturnType<typeof createDraftActions>;
