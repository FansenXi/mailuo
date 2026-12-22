import {useEffect} from 'react';
import {type WorkspaceViewEdit} from '../../workspace';
import {authoredNodeHeading, authoredNodeLabel} from '../../authored-node-styles';
import {authoredLayerLayoutMode} from '../../../../../packages/view-engine/src/index.js';
import type {CanvasPlacement} from '../../spatial/contracts';
import type {SelectedItems} from './useSelectedItems';
import type {Selection} from './useSelectionState';
import type {Viewport} from './useViewportState';
import type {Styles} from '../layers/useStylesState';
import type {AuthoredScene} from './useAuthoredScene';
import type {CatalogLabels} from '../records/useCatalogLabels';
import type {Reader} from '../reading/useReaderState';
import type {Positions} from './usePositionsState';
import type {Views} from '../layers/useViews';
import type {Transitions} from '../navigation/useTransitionsState';
import type {Feedback} from '../project/useFeedbackState';
import type {PersistView} from '../layers/createPersistView';
import type {Session} from '../project/useSessionState';
import type {History} from '../project/useHistory';
import type {Layers} from '../layers/useLayersState';

type Inputs = {
  selectedItems: SelectedItems; selection: Selection; viewport: Viewport; styles: Styles;
  authoredScene: AuthoredScene; catalogLabels: CatalogLabels; reader: Reader; positions: Positions;
  views: Views; transitions: Transitions; feedback: Feedback; persistView: PersistView; session: Session;
  history: History; layers: Layers;
};

export function usePositionEditor({
  selectedItems: {authoredSelection},
  selection: {selectedNodeRenderId, selected},
  viewport: {latestNodeDisplay},
  styles: {nodeStyleOpen},
  authoredScene: {authoredNodeStyles, authoredCanvas},
  catalogLabels: {selectedName, selectedRecord},
  reader: {previewReading},
  positions: {positionDisplayId, placingPosition, setPlacingPosition},
  views: {authoredConfig},
  transitions: {mode},
  feedback: {setNotice},
  persistView: {persistViewChange},
  session: {ws},
  history: {projectService, submitEdit},
  layers: {confirmPositionChange},
}: Inputs){
  const selectedStyleNode=authoredSelection.find(node=>node.renderId===selectedNodeRenderId);
  if(selectedStyleNode)latestNodeDisplay.current=selectedStyleNode.nodeDisplayId;
  else if(!nodeStyleOpen)latestNodeDisplay.current=undefined;
  const selectionStyle=selectedStyleNode?authoredNodeStyles?.value?.styles.get(selectedStyleNode.renderId):undefined;
  const selectionTitle=selectionStyle?authoredNodeLabel(selectionStyle,'selected',selectedName):selectedName;
  const readingTitle=previewReading?authoredNodeHeading(selectionStyle,selectedName,true):selectionTitle;
  const positionDisplay=positionDisplayId?authoredConfig?.nodeDisplays.find(node=>node.id===positionDisplayId&&node.entityId===selected):undefined;
  const positionRenderId=positionDisplay?authoredSelection.find(node=>node.nodeDisplayId===positionDisplay.id)?.renderId:undefined;
  const positionLayer=positionDisplay&&authoredConfig?.layers.find(layer=>layer.id===positionDisplay.layerId);
  const positionAuto=!!positionLayer&&authoredLayerLayoutMode(positionLayer,authoredConfig?.nodeDisplays.filter(node=>node.layerId===positionLayer.id))==='auto';
  const effectivePosition=positionAuto&&positionRenderId?authoredCanvas.scene?.positions.get(positionRenderId):positionDisplay?.position;
  const placement:CanvasPlacement|undefined=mode==='position'&&placingPosition&&selectedRecord&&(!positionDisplayId||positionRenderId)
    ?{recordId:selectedRecord.id,renderId:positionRenderId,onPlace:point=>{
      if(!point||!Number.isFinite(point.x)||!Number.isFinite(point.y)){
        setNotice('无法从当前角度确定位置。可以调整角度或输入坐标。');
        return;
      }
      setPlacingPosition(false);
      void changeNodePosition({type:'position.set',id:selectedRecord.id,x:Number(point.x.toFixed(2)),y:Number(point.y.toFixed(2))})
        .catch(error=>setNotice(`位置未保存。${String(error)}`));
    }}:undefined;
  useEffect(()=>{
    if(!placingPosition)return;
    const cancel=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){setPlacingPosition(false);setNotice('已取消画布放置');}
    };
    window.addEventListener('keydown',cancel);
    return ()=>window.removeEventListener('keydown',cancel);
  },[placingPosition]);

  async function changeNodePosition(edit:WorkspaceViewEdit){
    if(!positionDisplayId||edit==='undo'||edit==='redo'){await persistViewChange(edit);return;}
    if(!authoredConfig||!positionDisplay)throw Error('当前节点显示已不可用');
    if(edit.type!=='position.set'&&edit.type!=='position.remove')throw Error('当前操作只能调整节点的显示位置');
    if(edit.type==='position.remove')throw Error('请在图层设置中启用自动排布');
    if(!ws||!positionRenderId)throw Error('节点的当前排布尚未计算完成');
    const base=authoredCanvas.scene?.positions.get(positionRenderId);if(!base)throw Error('节点的当前排布尚未计算完成');
    const delta={x:edit.x-base.x,y:edit.y-base.y};if(!delta.x&&!delta.y)return;
    const plan=await projectService.previewPositionOffset({viewId:ws.view.id,items:[{node:positionDisplay,position:base}],delta});
    const accepted=await confirmPositionChange(plan,ws);if(!accepted)return;
    await submitEdit(ws,{commit:()=>projectService.commitPositionOffset(plan,accepted)});
  }

  return {
    selectedStyleNode, selectionTitle, readingTitle, positionDisplay, positionRenderId, effectivePosition,
    placement, changeNodePosition
  };
}

export type PositionEditor = ReturnType<typeof usePositionEditor>;
