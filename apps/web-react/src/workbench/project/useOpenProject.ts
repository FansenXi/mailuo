import {sessionKey} from '../../useWorkspaceHistory';
import {useEffect} from 'react';
import {selectWorkspaceView, workspaceRecord, workspaceHas, type Workspace} from '../../workspace';
import {openingReadingLayer} from '../../reading-entry';
import type {WritingWindow} from '../../useWritingWindows';
import {readWorkLocation} from '../../work-location';
import {readPinnedWindows} from '../../pinned-window-storage';
import {getName} from '../../record-labels';
import {ProjectEditOutcomeError, type ProjectChoice} from '../../project-service';
import {ProjectClient, type RemoteProjectSnapshot} from '../../project-client';
import {authoredReadingRoutes, inspectAuthoredDisplay, type CanvasSelectionItem} from '../../../../../packages/view-engine/src/index.js';
import {nodeDisplayRenderId, relationDisplayRenderId, planPreviewReading, readingContextOf, type ReadingScope} from '../../preview-reading';
import {emptyVisits, visitsFrom} from '../../visit-stack';
import type {LayerVisit, VisitFrame} from '../reading/visit-types';
import {workspaceViewScope} from './view-scope';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {DraftActions} from '../drafts/createDraftActions';
import type {SourceEditor} from '../sources/createSourceEditor';

type Inputs =
  Pick<WorkbenchState,
    'session' | 'catalog' | 'reader' | 'dock' | 'drafts' | 'transitions' | 'layers' | 'styles' | 'clipboard' |
    'deletion' | 'relations' | 'lineSelection' | 'searchForm' | 'research' | 'viewport' | 'selection' |
    'records' | 'positions'
  > &
  Pick<WorkspaceModel, 'history' | 'tools'> &
  {draftActions: DraftActions; sourceEditor: SourceEditor};

export function useOpenProject({
  session: {
    cacheKeyRef, latestWorkspace, checkpointTarget, setReadonlyCheckpointNotice, revisionClock,
    setWorkspaceCacheKey, setProjectSessionId, setProjectReadOnly, importedDuringStartup, installWorkspace,
    pendingResumeFocus, resumeFocusGuard, setStartPage, startPage, setStartupError
  },
  catalog: {editorData},
  reader: {setPick, setExpandedSummary, pendingComparison, previewEditSnapshot, setPreviewReading},
  dock: {restoredPinsSession, layout, editors, setDockTab},
  drafts: {clearLiteratureDrafts},
  transitions: {setMode},
  layers: {
    setLayerEditor, setLayerVisits, setRouteReveal, setEditingReveal, layerCameraCache, layerSelectionCache,
    pendingAuthoringLayerFocus, pendingLayerFocus, pendingLayerReturn, setAuthoringLayerId,
    setLayerWorkspaceMode
  },
  styles: {setStylePanelOpen, setNodeStyleOpen},
  clipboard: {setCopyDisplayIds},
  deletion: {setDeletePrompt},
  relations: {setActiveRelationRole, setEditingRelation, setRelRoles, setRelationValues, setRelationType},
  lineSelection: {clearRelationSelection, setRelationSelection},
  searchForm: {setSearch, setReveal},
  research: {setContextId, setContextView, setUnitScope, setUnitTrail, setEntryAnchor},
  viewport: {setZoom, pendingWorkCamera},
  selection: {canvasSelectionScope, replaceSelection},
  records: {setRecordDraftTarget, setTypeId},
  positions: {setPositionHistoryDraft},
  history: {projectService, resetOutcome},
  tools: {resetTools, setCanvasLinkCompletion},
  draftActions: {clearEditorDraft, setCanvasCreateDraft},
  sourceEditor: {loadSource},
}: Inputs) {
  function saveScopedWorkspace(current: Workspace, key = cacheKeyRef.current): Promise<void> {
    if (current !== latestWorkspace.current) return Promise.reject(Error('工作区已变化，请重新操作'));
    return projectService.syncCurrent(key);
  }
  function restoreReadingPick(
    scope: string,
    data: Workspace,
    reading: ReadingScope,
    focus: {displayId: string; recordId: string} | undefined,
    selection: CanvasSelectionItem[],
  ) {
    const selected = selection.at(-1),
      renderId = selected?.renderId,
      inspected = inspectAuthoredDisplay(data.view);
    if (!focus || !renderId || inspected.status !== 'authored' || !workspaceHas(data, 'records', focus.recordId)) return;
    const config = inspected.config;
    if (!config.nodeDisplays.some((n) => n.id === focus.displayId && n.entityId === focus.recordId)) return;
    const graph = editorData(data);
    const routes = authoredReadingRoutes({
      config,
      viewId: data.view.id,
      nodeDisplayId: focus.displayId,
      graph: graph.snapshot,
      schema: graph.schema,
      allowIncompleteRelations: true,
    });
    const held = planPreviewReading({config, viewId: data.view.id, scope: reading, selectedDisplayId: focus.displayId, routes});
    if (held.subjectDisplayId && [...held.localRenderIds, ...held.targetRenderIds].includes(renderId))
      setPick({
        view: scope,
        scope: reading,
        selection,
        held,
        intent: {renderId, center: false, layout: held.scope === 'focus' ? readingContextOf(held) : undefined},
      });
  }
  async function adoptRemoteProject(
    client: ProjectClient,
    snapshot: RemoteProjectSnapshot,
    name: string,
    entry: 'open-file' | 'edit' | 'resume' = 'edit',
    expected?: ProjectChoice,
  ) {
    const initial = await projectService.bindRemote(client, snapshot, name, expected),
      key = `remote:${client.sessionId}`;
    const place =
      entry === 'resume' && !snapshot.readOnly && !client.pending() && !checkpointTarget.current
        ? readWorkLocation(client.sessionId, initial, (id) => workspaceHas(initial, 'records', id))
        : undefined;
    const data = place ? selectWorkspaceView(initial, place.viewId) : initial;
    const blockedCheckpoint = snapshot.readOnly && checkpointTarget.current?.sessionId === client.sessionId;
    setReadonlyCheckpointNotice(blockedCheckpoint ? client.sessionId : undefined);
    if (blockedCheckpoint) checkpointTarget.current = undefined;
    const restored: WritingWindow[] = snapshot.readOnly
      ? []
      : readPinnedWindows(client.sessionId).flatMap((pin) => {
          const view = data.viewEditors.find((item) => item.view.id === pin.viewId)?.view;
          const config = view && inspectAuthoredDisplay(view);
          const display = config?.status === 'authored' && config.config.nodeDisplays.find((node) => node.id === pin.displayId);
          const record = display && workspaceRecord(data, display.entityId);
          if (!display || !record) return [];
          return [
            {
              id: crypto.randomUUID(),
              placement: pin.placement,
              frame: pin.frame,
              dirty: false,
              session: {
                scope: JSON.stringify([key, client.sessionId, data.id, pin.viewId]),
                viewId: pin.viewId,
                parentId: display.id,
                layerId: display.layerId,
                record,
                title: getName(record, data.presentation) || '未命名记录',
                revision: revisionClock.current,
              },
            },
          ];
        });
    restoredPinsSession.current = snapshot.readOnly ? undefined : client.sessionId;
    layout.restore(restoredPinsSession.current);
    editors.restore(restored);
    cacheKeyRef.current = key;
    setWorkspaceCacheKey(key);
    setProjectSessionId(client.sessionId);
    setProjectReadOnly(snapshot.readOnly);
    importedDuringStartup.current = true;
    installWorkspace(data);
    clearEditorDraft();
    clearLiteratureDrafts();
    setMode('explore');
    setLayerEditor(undefined);
    setStylePanelOpen(false);
    setNodeStyleOpen(false);
    setCopyDisplayIds(undefined);
    resetTools();
    setCanvasLinkCompletion(undefined);
    setCanvasCreateDraft(undefined);
    setDeletePrompt(undefined);
    setActiveRelationRole(null);
    setEditingRelation(undefined);
    setRelRoles({});
    setRelationValues({});
    loadSource('');
    clearRelationSelection();
    setSearch('');
    setContextId('');
    setContextView(undefined);
    setUnitScope(undefined);
    setUnitTrail([]);
    setEntryAnchor('');
    setExpandedSummary(undefined);
    setLayerVisits(emptyVisits());
    setPick(undefined);
    setRouteReveal(undefined);
    setEditingReveal(undefined);
    setReveal(undefined);
    setZoom(0.62);
    layerCameraCache.current.clear();
    layerSelectionCache.current.clear();
    pendingAuthoringLayerFocus.current = undefined;
    pendingLayerFocus.current = undefined;
    pendingLayerReturn.current = undefined;
    const scope = workspaceViewScope(key, client.sessionId, data);
    pendingWorkCamera.current = place?.camera ? {viewScope: scope, reading: place.reading, camera: place.camera} : undefined;
    const node = place?.node,
      renderId = node && nodeDisplayRenderId(data.view.id, node.id);
    const selection = node && renderId ? [{recordId: node.entityId, nodeDisplayId: node.id, renderId}] : [];
    const other = place?.readingResume?.comparison;
    const line = place?.line;
    setDockTab(place?.readingState?.dockTab ?? 'layers');
    if (line && !other && data.editor.snapshot.relations.has(line.relationId))
      setRelationSelection({
        id: line.relationId,
        renderId: relationDisplayRenderId(data.view.id, line.id),
        subject: node?.entityId ?? '',
      });
    pendingComparison.current = other && renderId ? {scope, primary: renderId, other} : undefined;
    if (place?.readingResume && place.reading) {
      const visits: LayerVisit[] = [];
      for (const v of place.readingResume.visits) {
        const visitScope = workspaceViewScope(key, client.sessionId, data, v.viewId),
          visitRender = v.displayId && nodeDisplayRenderId(v.viewId, v.displayId);
        const frame: VisitFrame = {
          viewId: v.viewId,
          viewScope: visitScope,
          recordId: v.recordId,
          renderId: visitRender,
          layerId: v.layerId,
          selection: visitRender ? [{recordId: v.recordId, nodeDisplayId: v.displayId, renderId: visitRender}] : [],
          searchPicked: [],
          camera: {mode: '3d', state: v.camera},
          sourceDisplayId: v.displayId,
          focus: v.focus,
          dock: v.dockTab ? {search: '', dockTab: v.dockTab} : undefined,
          location: v.location,
          expanded: v.expanded,
          reader: {viewScope: visitScope, scope: v.scope, layerId: v.layerId, fromFile: true, hierarchy: v.hierarchy, details: v.details},
        };
        visits.push(
          v.kind === 'route'
            ? {...frame, kind: 'route', direction: v.direction!, landingDisplayId: v.landingDisplayId!}
            : {...frame, kind: v.kind},
        );
      }
      setLayerVisits(visitsFrom(visits));
      restoreReadingPick(scope, data, place.reading, place.readingResume.focus, selection);
    }
    pendingResumeFocus.current =
      entry === 'resume' && node && renderId && !place?.reading && !snapshot.readOnly && !client.pending() && !blockedCheckpoint
        ? {
            scope,
            session: client.sessionId,
            viewId: data.view.id,
            recordId: node.entityId,
            displayId: node.id,
            layerId: node.layerId,
            renderId,
          }
        : undefined;
    if (!pendingResumeFocus.current) resumeFocusGuard.current?.dispose();
    canvasSelectionScope.current = scope;
    replaceSelection(selection);
    setRecordDraftTarget(undefined);
    setPositionHistoryDraft(false);
    resetOutcome(
      client.pending()
        ? {session: sessionKey(key, client.sessionId), message: new ProjectEditOutcomeError('unknown').message}
        : undefined,
    );
    setTypeId(data.editor.schema.listRecordTypes()[0]?.id ?? '');
    setRelationType(data.editor.schema.toJSON().relationTypes[0]?.id ?? '');
    const url = new URL(window.location.href);
    url.search = '';
    url.searchParams.set('project-session', client.sessionId);
    window.history.replaceState(null, '', url);
    const first = entry === 'open-file' ? openingReadingLayer(data.view, data.editor.snapshot) : undefined;
    // Layer IDs can recur in a copy. Only a location from the incoming
    // session may override the new view's default visible layer.
    const layerId = place?.readingState?.layerId ?? node?.layerId ?? first;
    setAuthoringLayerId(layerId ?? '');
    if (first || place?.reading) {
      previewEditSnapshot.current = undefined;
      setPreviewReading({
        viewScope: scope,
        layerId,
        scope: place?.reading ?? 'pyramid',
        fromFile: true,
        hierarchy: place?.readingState?.hierarchy ?? false,
        details: place?.readingState?.details ?? !!node,
      });
      setLayerWorkspaceMode('preview');
    } else if (node && !place?.camera) {
      pendingAuthoringLayerFocus.current = {viewScope: scope, layerId: node.layerId, plan: {kind: 'node', nodeDisplayId: node.id}};
    }
    setStartPage(false);
  }
  useEffect(() => {
    let active = true;
    async function initialize() {
      try {
        if (startPage) return;
        const remoteId = new URL(window.location.href).searchParams.get('project-session');
        if (remoteId) {
          const {client, snapshot} = await ProjectClient.resume(remoteId);
          if (active) await adoptRemoteProject(client, snapshot, snapshot.name, 'resume');
          else client.disconnect();
          return;
        }
        throw Error('项目会话不可用，请从首页打开项目文件或新建项目。');
      } catch (error) {
        if (active) setStartupError(error instanceof Error ? error.message : String(error));
      }
    }
    void initialize();
    return () => {
      active = false;
    };
  }, []);

  return {saveScopedWorkspace, restoreReadingPick, adoptRemoteProject};
}

export type OpenProject = ReturnType<typeof useOpenProject>;
