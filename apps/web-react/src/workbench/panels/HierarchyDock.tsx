import type {ReactNode} from 'react';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {WorkspaceActions} from '../useWorkspaceActions';

type Inputs =
  Pick<WorkbenchState, 'dock' | 'reader' | 'files' | 'relations' | 'layers'> &
  Pick<WorkspaceModel, 'tools' | 'catalogLabels' | 'views'> &
  Pick<WorkspaceActions, 'panels' | 'availability' | 'layerChanges'> &
  {children: ReactNode};

export function HierarchyDock({
  dock: {dockTab, setDockTab},
  reader: {hierarchyOpen},
  files: {projectPreparing},
  relations: {participantReview},
  layers: {layerWorkspaceMode},
  tools: {relationChoiceBusy, canvasTypeLocked},
  catalogLabels: {empty},
  views: {authoredConfig},
  panels: {hierarchy},
  availability: {layerToolsDisabled},
  layerChanges: {openLayerEditor},
  children,
}: Inputs) {
  return (
    <>
      <aside
        {...hierarchy.props}
        id="structure-dock"
        className="structure-dock"
        data-tab={dockTab}
        aria-label="层级面板"
        hidden={!hierarchyOpen}
        inert={projectPreparing || relationChoiceBusy || !!participantReview || canvasTypeLocked ? true : undefined}
      >
        {hierarchy.handle}
        <div className="dock-title">
          {hierarchy.panel.place !== 'floating' && <strong>层级</strong>}
          {layerWorkspaceMode === 'edit' && (
            <>
              <button type="button" disabled={layerToolsDisabled} onClick={() => openLayerEditor({focusName: true})}>
                新建图层
              </button>
              {(!empty || !!authoredConfig?.layers.length) && (
                <button type="button" disabled={layerToolsDisabled} onClick={() => openLayerEditor()}>
                  编辑图层
                </button>
              )}
            </>
          )}
        </div>
        <div className="dock-tabs" role="tablist" aria-label="层级面板视图">
          {(
            [
              ['layers', '图层'],
              ['search', '搜索'],
              ['topics', '专题'],
            ] as const
          ).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={dockTab === id} onClick={() => setDockTab(id)}>
              {label}
            </button>
          ))}
        </div>
        {children}

        {hierarchy.grip}
      </aside>
    </>
  );
}
