import type {AuthoredViewNodeDisplay} from '../../../../../packages/core-model/src/index.js';
import {nodeDisplayRenderId} from '../../preview-reading';
import type {Selection} from '../canvas/useSelectionState';
import type {Viewport} from '../canvas/useViewportState';
import type {Session} from '../project/useSessionState';
import type {Views} from '../layers/useViews';
import type {Reader} from '../reading/useReaderState';
import type {SearchForm} from '../search/useSearchFormState';
import type {Layers} from '../layers/useLayersState';
import type {EmptyState} from '../canvas/createEmptyState';
import type {CatalogLabels} from './useCatalogLabels';

type Inputs = {
  selection: Selection; viewport: Viewport; session: Session; views: Views; reader: Reader;
  searchForm: SearchForm; layers: Layers; emptyState: EmptyState; catalogLabels: CatalogLabels;
};

export function createRecordSelection({
  selection: {replaceSelection, canvasSelectionRef},
  viewport: {latestNodeDisplay, displayReveal},
  session: {ws},
  views: {viewScopeId},
  reader: {setPick},
  searchForm: {setSearchPicked},
  layers: {setFocusContextRenderIds, setAuthoringLayerId},
  emptyState: {empty},
  catalogLabels: {types},
}: Inputs){
  // Publish the lead and its concrete display together. Otherwise selection
  // reconciliation would project the new record with the old canvas selection.
  function selectSingleDisplay(viewId:string,recordId:string,nodeDisplayId:string){
    const renderId=nodeDisplayRenderId(viewId,nodeDisplayId);
    const chosen=[{recordId,nodeDisplayId,renderId}];
    replaceSelection(chosen);latestNodeDisplay.current=nodeDisplayId;
    return renderId;
  }
  function selectAuthoredDisplay(node:AuthoredViewNodeDisplay,revealMode?:'record'|'explore',group?:ReadonlySet<string>){
    if(!ws||!viewScopeId)return;
    setPick(undefined);setSearchPicked([]);setFocusContextRenderIds(undefined);setAuthoringLayerId(node.layerId);
    const previous=canvasSelectionRef.current.at(-1)?.renderId;
    const renderId=selectSingleDisplay(ws.view.id,node.entityId,node.id);
    displayReveal.current=revealMode?{renderId,scope:viewScopeId,mode:revealMode,group,previous,
      focusCanvas:revealMode==='explore'||empty&&!types.length}:undefined;
  }

  return {selectSingleDisplay, selectAuthoredDisplay};
}

export type RecordSelection = ReturnType<typeof createRecordSelection>;
