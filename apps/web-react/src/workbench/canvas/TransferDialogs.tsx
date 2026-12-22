import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {getName} from '../../record-labels';
import {LayerCopyPanel} from '../../LayerCopyPanel';
import {CutPastePanel} from '../../CutPastePanel';
import type {Clipboard} from './useClipboardState';
import type {Session} from '../project/useSessionState';
import type {Catalog} from '../project/useCatalogState';
import type {Views} from '../layers/useViews';
import type {CatalogLabels} from '../records/useCatalogLabels';
import type {InspectLine} from '../relations/useInspectLine';
import type {BranchTransfer} from './createBranchTransfer';
import type {Layers} from '../layers/useLayersState';
import type {TopicCommands} from './useTopicCommands';
import type {History} from '../project/useHistory';
import type {Selection} from './useSelectionState';
import type {Live} from '../drafts/useLiveState';
import type {Feedback} from '../project/useFeedbackState';

type Inputs = {
  clipboard: Clipboard; session: Session; catalog: Catalog; views: Views; catalogLabels: CatalogLabels;
  inspectLine: InspectLine; branchTransfer: BranchTransfer; layers: Layers; topicCommands: TopicCommands;
  history: History; selection: Selection; live: Live; feedback: Feedback;
};

export function TransferDialogs({
  clipboard: {
    copyDisplayIds, copyPlanRef, setCopyDisplayIds, cutPanelOpen, cutMark, cutPreviewSelection, setCutMark,
    setCutPanelOpen
  },
  session: {ws, draftSession, currentSession, latestWorkspace},
  catalog: {snapshot},
  views: {viewScopeId, authoredConfig, authoringLayer},
  catalogLabels: {referenceRecordNames, canvasRoleName},
  inspectLine: {relationName},
  branchTransfer: {previewLayerCopy, applyLayerCopy},
  layers: {layerWorkspaceMode, confirmManualLayout},
  topicCommands: {topicTools},
  history: {projectService, writingWorkspace, submitEdit},
  selection: {canvasSelectionRef},
  live: {liveQueue, liveInputs},
  feedback: {setNotice},
}: Inputs){
  return <>
    {copyDisplayIds&&ws&&snapshot&&<LayerCopyPanel key={viewScopeId} view={ws.view} snapshot={snapshot} selectedDisplayIds={copyDisplayIds}
      recordName={id=>referenceRecordNames.get(id)??'找不到原记录'}
      recordMatchName={id=>getName(snapshot.records.get(id),ws.presentation)||'未命名记录'}
      relationName={relationName} onPreview={previewLayerCopy} onApply={applyLayerCopy} onClose={()=>{copyPlanRef.current=undefined;setCopyDisplayIds(undefined);}}/>}
    {layerWorkspaceMode==='edit'&&cutPanelOpen&&cutMark&&ws&&authoredConfig&&cutMark.session===draftSession&&<CutPastePanel
      key={JSON.stringify([cutMark.session,ws.view.id,cutMark.nodes.map(node=>node.id)])} nodes={cutMark.nodes} moveUnder={topicTools.moveUnder}
      layers={authoredConfig.layers.map(layer=>({id:layer.id,name:layer.name}))} initialLayerId={ws.view.id===cutMark.viewId?cutMark.initialLayerId:authoringLayer?.id??authoredConfig.layers[0]?.id??''}
      roleName={canvasRoleName} relationName={relationName} recordName={id=>referenceRecordNames.get(id)??'找不到原记录'}
      onInvalidate={()=>{projectService.cancelCutPreview();cutPreviewSelection.current=undefined;}}
      onPreview={async (targets,removeTransitions)=>{
        const selection=structuredClone(canvasSelectionRef.current);await liveQueue.current;
        await liveInputs.idle();if(liveInputs.hasUnprocessed(draftSession))throw Error('请先核对并处理已接受的输入。');
        if(cutMark.session!==currentSession()||latestWorkspace.current?.view.id!==ws.view.id||!sameValue(selection,canvasSelectionRef.current))
          throw Error('项目、视图或选择已变化，请重新预览。');
        const result=await projectService.previewCut(ws.view.id,targets,removeTransitions);
        if(!sameValue(selection,canvasSelectionRef.current)){projectService.cancelCutPreview();throw Error('选择已变化，请重新预览。');}
        cutPreviewSelection.current=selection;return result;
      }} onConfirm={async preview=>{
        await liveQueue.current;
        await liveInputs.idle();if(liveInputs.hasUnprocessed(draftSession))throw Error('请先核对并处理已接受的输入。');
        const layoutChanges=preview.requiresConfirmation??[];
        if(layoutChanges.length&&!await confirmManualLayout(layoutChanges))return;
        if(!cutPreviewSelection.current||!sameValue(cutPreviewSelection.current,canvasSelectionRef.current)||
          cutMark.session!==currentSession()||latestWorkspace.current?.view.id!==ws.view.id)
          throw Error('项目、视图或选择已变化，请重新预览。');
        if(writingWorkspace.current)throw Error('请等待当前操作完成。');
        await submitEdit(ws,{commit:()=>projectService.confirmCut(ws.view.id,preview,JSON.stringify(cutPreviewSelection.current),layoutChanges.length>0)});
        setCutMark(undefined);setCutPanelOpen(false);setNotice('已粘贴，可撤销。');
      }} onCancel={()=>{projectService.cancelCutPreview();cutPreviewSelection.current=undefined;setCutPanelOpen(false);}}/>}
  </>;
}
