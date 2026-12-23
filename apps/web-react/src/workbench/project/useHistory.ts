import {useWorkspaceHistory} from '../../useWorkspaceHistory';
import {useEffect, useRef} from 'react';
import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {ProjectService, type ProjectServiceHost} from '../../project-service';
import type {WorkbenchState} from '../useWorkbenchState';

type Inputs =
  Pick<WorkbenchState,
    'positions' | 'research' | 'styles' | 'layers' | 'creation' | 'drafts' | 'session' | 'transitions' |
    'records' | 'relations' | 'sources' | 'searchForm' | 'live' | 'feedback' | 'fusion' | 'selection' |
    'clipboard' | 'catalog'
  >;

export function useHistory({
  catalog: {prepareCatalog, yieldPublication},
  positions: {positionHistoryDraft, batchPositionGroup},
  research: {contextHistoryDraft, liveContextGroups},
  styles: {nodeHistoryDraft, edgeHistoryDraft},
  layers: {layerHistoryDraft, layerUntrackedDraft},
  creation: {canvasCreateDraft, canvasCreateDraftRef},
  drafts: {draftClock, editorDraftDirtyRef},
  session: {
    latestWorkspace, revisionClock, ws, workspaceCacheKey, projectReadOnly, installWorkspace, currentSession,
    draftSession
  },
  transitions: {modeRef},
  records: {recordDraftTargetRef, typeIdRef},
  relations: {editingRelationRef, relationTypeRef},
  sources: {editingSourceRef},
  searchForm: {searchBatchGroup},
  live: {liveInputs},
  feedback: {setNotice},
  fusion: {fusionSelection, setFusionSelection},
  selection: {canvasSelectionRef},
  clipboard: {setCutMark, setCutPanelOpen},
}: Inputs) {
  const recoveryOtherDraftRef = useRef({
    positionHistoryDraft,
    contextHistoryDraft,
    nodeHistoryDraft,
    edgeHistoryDraft,
    layerHistoryDraft,
    layerUntrackedDraft,
    canvasCreateDraft,
  });
  recoveryOtherDraftRef.current = {
    positionHistoryDraft,
    contextHistoryDraft,
    nodeHistoryDraft,
    edgeHistoryDraft,
    layerHistoryDraft,
    layerUntrackedDraft,
    canvasCreateDraft,
  };
  const serviceHost = useRef<Omit<ProjectServiceHost, 'workspace' | 'revision'> | undefined>(undefined);
  const serviceRef = useRef<ProjectService | undefined>(undefined);
  if (!serviceRef.current)
    serviceRef.current = new ProjectService(() => {
      if (!serviceHost.current) throw Error('项目服务尚未准备好');
      // A following operation can start before React paints the previous one.
      // Capture its workspace and UI revision together at service call time.
      return {
        ...serviceHost.current,
        prepareCatalog,
        yieldPublication,
        pendingInputFrame: () => liveInputs.pendingInputFrame(),
        draftRevision: draftClock.current,
        workspace: latestWorkspace.current,
        revision: revisionClock.current,
      };
    });
  const projectService = serviceRef.current;
  const currentDraft = () => ({
    draftRevision: draftClock.current,
    mode: modeRef.current,
    dirty: editorDraftDirtyRef.current,
    recordId: recordDraftTargetRef.current?.record.id,
    recordType: typeIdRef.current,
    relationId: editingRelationRef.current?.id,
    relationType: relationTypeRef.current,
    sourceId: editingSourceRef.current?.id,
    sourceLocator: editingSourceRef.current?.locator,
    canvasDraft: modeRef.current === 'explore' ? canvasCreateDraftRef.current : undefined,
    search: searchBatchGroup.current,
    position: batchPositionGroup.current,
    contexts: liveContextGroups.current,
  });
  const {
    historyState,
    historyError,
    setHistoryRetry,
    historyOutcome,
    setHistoryOutcome,
    historyRestores,
    recovery,
    resetOutcome,
    writingWorkspace,
    publish,
    submitEdit,
  } = useWorkspaceHistory({
    service: projectService,
    inputs: liveInputs,
    workspace: ws,
    key: workspaceCacheKey,
    readOnly: projectReadOnly,
    latest: () => latestWorkspace.current,
    install: installWorkspace,
    session: currentSession,
    confirm: (message) => setNotice(message, 'confirmation'),
    drafts: currentDraft,
    comparison: (current) => {
      const selected = fusionSelection;
      if (
        !selected ||
        selected.session !== currentSession() ||
        selected.viewId !== current.view.id ||
        selected.revision !== revisionClock.current ||
        !sameValue(canvasSelectionRef.current, selected.items)
      )
        return;
      return {
        items: selected.items,
        current: () => sameValue(canvasSelectionRef.current, selected.items),
        update: (separated) =>
          setFusionSelection((previous) =>
            previous === selected ? {...previous, revision: revisionClock.current, separated} : previous,
          ),
      };
    },
  });
  useEffect(() => {
    const close = (event: PageTransitionEvent) => {
      if (!event.persisted) projectService.dispose();
    };
    window.addEventListener('pagehide', close);
    return () => {
      window.removeEventListener('pagehide', close);
      projectService.dispose();
    };
  }, [projectService]);
  useEffect(() => {
    projectService.cutSelection();
    setCutMark(undefined);
    setCutPanelOpen(false);
  }, [projectService, draftSession]);
  const canPanelUndo = !historyOutcome && !!ws && historyState?.key === workspaceCacheKey && historyState.canUndo;
  const canPanelRedo = !historyOutcome && !!ws && historyState?.key === workspaceCacheKey && historyState.canRedo;
  const historyPending = !!ws && !projectReadOnly && historyState?.key !== workspaceCacheKey;

  return {
    recoveryOtherDraftRef, serviceHost, projectService, currentDraft, historyError, setHistoryRetry,
    historyOutcome, setHistoryOutcome, historyRestores, recovery, resetOutcome, writingWorkspace, publish,
    submitEdit, canPanelUndo, canPanelRedo, historyPending
  };
}

export type History = ReturnType<typeof useHistory>;
