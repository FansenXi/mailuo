import type {ReactNode} from 'react';
import type {Panels} from './usePanels';
import type {Dock} from './useDockState';
import type {Reader} from '../reading/useReaderState';
import type {Files} from '../project/useFilesState';
import type {Tools} from '../canvas/useTools';
import type {Relations} from '../relations/useRelationsState';
import type {Layers} from '../layers/useLayersState';
import type {Availability} from '../project/createAvailability';
import type {LayerChanges} from '../layers/createLayerChanges';
import type {EmptyState} from '../canvas/createEmptyState';
import type {Views} from '../layers/useViews';

type Inputs = {
  panels: Panels; dock: Dock; reader: Reader; files: Files; tools: Tools; relations: Relations; layers: Layers;
  availability: Availability; layerChanges: LayerChanges; emptyState: EmptyState; views: Views;
  children: ReactNode;
};

export function HierarchyDock({
  panels: {hierarchy},
  dock: {dockTab, setDockTab},
  reader: {hierarchyOpen},
  files: {projectPreparing},
  tools: {relationChoiceBusy, canvasTypeLocked},
  relations: {participantReview},
  layers: {layerWorkspaceMode},
  availability: {layerToolsDisabled},
  layerChanges: {openLayerEditor},
  emptyState: {empty},
  views: {authoredConfig},
  children,
}: Inputs){
  return <>
    <aside {...hierarchy.props} id="structure-dock" className="structure-dock" data-tab={dockTab} aria-label="层级面板" hidden={!hierarchyOpen} inert={projectPreparing||relationChoiceBusy||!!participantReview||canvasTypeLocked?true:undefined}>
      {hierarchy.handle}
      <div className="dock-title">{hierarchy.panel.place!=='floating'&&<strong>层级</strong>}
        {layerWorkspaceMode==='edit'&&<><button type="button" disabled={layerToolsDisabled} onClick={()=>openLayerEditor({focusName:true})}>新建图层</button>
        {(!empty||!!authoredConfig?.layers.length)&&<button type="button" disabled={layerToolsDisabled} onClick={()=>openLayerEditor()}>编辑图层</button>}</>}
      </div>
      <div className="dock-tabs" role="tablist" aria-label="层级面板视图">
        {([['layers','图层'],['search','搜索'],['topics','专题']] as const).map(([id,label])=><button key={id} type="button" role="tab" aria-selected={dockTab===id} onClick={()=>setDockTab(id)}>{label}</button>)}
      </div>
    {children}

      {hierarchy.grip}
    </aside>
  </>;
}
