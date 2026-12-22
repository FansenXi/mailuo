import {RecordPositionPanel} from '../../RecordPositionPanel';
import type {Transitions} from '../navigation/useTransitionsState';
import type {Session} from '../project/useSessionState';
import type {CatalogLabels} from '../records/useCatalogLabels';
import type {PositionEditor} from './usePositionEditor';
import type {Views} from '../layers/useViews';
import type {Positions} from './usePositionsState';
import type {History} from '../project/useHistory';
import type {Drafts} from '../drafts/useDraftsState';
import type {Live} from '../drafts/useLiveState';
import type {PositionInput} from './createPositionInput';

type Inputs = {
  transitions: Transitions; session: Session; catalogLabels: CatalogLabels; positionEditor: PositionEditor;
  views: Views; positions: Positions; history: History; drafts: Drafts; live: Live;
  positionInput: PositionInput;
};

export function PositionFields({
  transitions: {mode},
  session: {ws, draftSession},
  catalogLabels: {selectedRecord, selectedName},
  positionEditor: {positionDisplay, placement, positionRenderId, effectivePosition, changeNodePosition},
  views: {layerName, viewScopeId},
  positions: {setPlacingPosition, positionDisplayId, setPositionHistoryDraft},
  history: {canPanelUndo, canPanelRedo, historyOutcome},
  drafts: {editorDraftDirty, touchEditorDraft},
  live: {invalidPositionValues, liveInputRevision},
  positionInput: {queuePosition},
}: Inputs){
  return <>
    {mode==='position'&&ws&&selectedRecord&&<div className="form">
      {positionDisplay&&<p className="help">下方坐标仅影响「{layerName(positionDisplay.layerId)}」中的此处显示。</p>}
      <button type="button" className="zoom-chip" aria-pressed={!!placement} onClick={()=>setPlacingPosition(value=>!value)}
        disabled={!!positionDisplayId&&!positionRenderId}>{placement?'取消画布放置':'在画布点选新位置'}</button>
      {placement&&<p className="help">在画布上点一下以固定新位置，或按 Esc 取消。</p>}
      <RecordPositionPanel key={JSON.stringify([viewScopeId,selectedRecord.id,positionDisplayId])}
        allowUnfix={!positionDisplayId}
        recordId={selectedRecord.id} name={positionDisplay?`${selectedName} · ${layerName(positionDisplay.layerId)}`:selectedName}
        position={positionDisplayId?effectivePosition:ws.view.positions[selectedRecord.id]}
        canUndo={canPanelUndo} canRedo={canPanelRedo} historyBlocked={editorDraftDirty} onDraftChange={setPositionHistoryDraft} onDraftInput={touchEditorDraft}
        draftCache={invalidPositionValues} draftKey={JSON.stringify([draftSession,ws.view.id,selectedRecord.id,positionDisplayId])} outcomePending={historyOutcome?.session===draftSession} inputRevision={liveInputRevision}
        onLivePosition={(value,group,cancel,axis,input)=>queuePosition(value,group,cancel,ws.view.id,selectedRecord.id,positionDisplayId,axis,input)} onEdit={changeNodePosition}/>
    </div>}
  </>;
}
