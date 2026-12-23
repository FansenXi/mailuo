import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {materializeWorkspace} from '../../workspace';
import {ResearchContextPanel} from '../../ResearchContextPanel';
import {ContextRestoreConflict, isContextRestoreConflict} from '../../context-restore-conflict';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {WorkspaceActions} from '../useWorkspaceActions';

type Inputs =
  Pick<WorkbenchState,
    'transitions' | 'session' | 'reader' | 'layers' | 'clipboard' | 'styles' | 'fusion' | 'dock' | 'research' |
    'catalog' | 'live' | 'drafts' | 'selection' | 'viewport' | 'feedback'
  > &
  Pick<WorkspaceModel, 'views' | 'contextProjection' | 'catalogLabels' | 'history' | 'authoredScene'> &
  Pick<EditOperations, 'draftActions' | 'contextInput'> &
  Pick<WorkspaceActions, 'lineOptions' | 'contextNavigation' | 'availability' | 'contents' | 'selectNode'>;

export function ContextEditor({
  transitions: {mode},
  session: {
    ws, draftSession, latestWorkspace, cacheKeyRef, projectWriteContext, currentSession, revisionClock
  },
  reader: {detailsOpen, previewReading},
  layers: {layerEditorOpen},
  clipboard: {copyPanelOpen, cutPanelOpen},
  styles: {stylePanelOpen, nodeStyleOpen},
  fusion: {fusionSelection},
  dock: {topicHost},
  research: {
    contextId, context, setContextView, setUnitScope, setUnitTrail, queuedRestoreChoice, contextRestoreTarget,
    contextRestorePlans, restoringContext, setRestoreWriting, setQueuedRestoreChoice, requestedPin,
    reportContextDraft, contextDraftDirtyRef, resumedContext, contextPolicy, scopedSection, unitTrail,
    contextEntry
  },
  catalog: {panelData},
  live: {
    liveQueue, liveFailures, contextInputs, pinInputs, liveInputRevision, refreshLiveInputs, livePendingRef
  },
  drafts: {draftClock, touchEditorDraft, requestDraftAction},
  selection: {selected},
  viewport: {spatialControls},
  feedback: {setNotice},
  views: {authoredConfig, viewScopeId},
  contextProjection: {contextState, activeContextView},
  catalogLabels: {referenceRecordNames, fieldReferences},
  history: {projectService, submitEdit, publish, canPanelUndo, canPanelRedo, historyOutcome, recovery},
  authoredScene: {authoredCanvas},
  draftActions: {clearEditorDraft},
  contextInput: {queueContextEdit, queueContextPin},
  lineOptions: {relationReferences},
  contextNavigation: {
    chooseContext, focusContextMember, exploreContextMember, exploreSection, followSectionRecord,
    returnToPreviousSection, returnToContextEntry
  },
  availability: {hasContextRestoreDraft},
  contents: {layerContents},
  selectNode: {selectCanvasRecord},
}: Inputs) {
  return (
    <>
      {mode === 'context' && ws && (
        <ResearchContextPanel
          layoutHost={
            authoredConfig &&
            detailsOpen &&
            !layerEditorOpen &&
            !previewReading &&
            !copyPanelOpen &&
            !cutPanelOpen &&
            !stylePanelOpen &&
            !nodeStyleOpen &&
            !fusionSelection
              ? topicHost
              : null
          }
          key={JSON.stringify([draftSession, contextId])}
          workspace={ws}
          panelData={panelData!}
          document={context}
          state={contextState}
          recordName={(id) =>
            referenceRecordNames.get(id) ?? context?.claims.find((claim) => claim.id === id)?.statement ?? '找不到原记录'
          }
          sourceOptions={fieldReferences['source-reference']}
          relationOptions={relationReferences()}
          activeViewId={activeContextView}
          onChooseView={(viewId) => {
            setContextView(viewId ? {contextId, viewId} : undefined);
            setUnitScope(undefined);
            setUnitTrail([]);
          }}
          onChoose={(id) => chooseContext(id)}
          pendingContextId={
            queuedRestoreChoice?.session === draftSession && queuedRestoreChoice.kind === 'context' ? queuedRestoreChoice.id : undefined
          }
          onSave={async (proposed) => {
            const plan = await projectService.previewContext({kind: 'save', proposed});
            if (!plan.unchanged) await submitEdit(ws, {commit: () => projectService.commitContext(plan)});
            clearEditorDraft();
          }}
          onPreviewRestore={async (id, version) => {
            await liveQueue.current;
            const current = latestWorkspace.current,
              key = cacheKeyRef.current,
              target = JSON.stringify([draftSession, id, 'context', ws.view.id]);
            if (
              !current ||
              contextRestoreTarget.current !== target ||
              draftSession !== JSON.stringify([key, projectWriteContext.current.sessionId])
            )
              throw Error('项目或专题已变化，请重新选择版本。');
            const operation = {type: 'context.version.restore' as const, contextId: id, version, timestamp: new Date().toISOString()};
            try {
              const preview = await projectService.previewContext({
                kind: 'restore',
                contextId: id,
                version,
                timestamp: operation.timestamp,
              });
              if (latestWorkspace.current !== current || cacheKeyRef.current !== key || contextRestoreTarget.current !== target)
                throw Error('项目或专题已变化，请重新选择版本。');
              if (preview.summary.kind !== 'restore') throw Error('专题预览不可用');
              if (!preview.summary.canCommit) throw Error(preview.summary.blockers.join('；'));
              contextRestorePlans.current.set(preview.summary.previewSha256, preview);
              return {
                operation: {...operation, expectedPreviewSha256: preview.summary.previewSha256},
                mappingGroups: preview.summary.mappingGroups,
              };
            } catch (error) {
              if (isContextRestoreConflict(error)) throw new ContextRestoreConflict();
              throw error;
            }
          }}
          onRefreshRestore={async (id, version) => {
            await liveQueue.current;
            const current = latestWorkspace.current,
              target = JSON.stringify([draftSession, id, 'context', ws.view.id]),
              draftRevision = draftClock.current;
            const canAdopt = () =>
              contextRestoreTarget.current === target &&
              draftSession === currentSession() &&
              draftClock.current === draftRevision &&
              !hasContextRestoreDraft(draftSession);
            if (!current || contextRestoreTarget.current !== target) throw Error('项目或专题已变化，请重新选择版本。');
            if (!canAdopt()) throw Error('请先处理尚未生效的输入，草稿仍然保留。');
            const refreshed = await projectService.refreshCurrent(canAdopt);
            if (!canAdopt()) throw Error('项目或输入已变化，草稿仍然保留，请重新操作。');
            publish(refreshed);
            if (refreshed.workspace.view.id !== current.view.id) throw Error('原视图已变化，请重新选择专题和版本。');
            const refreshedRevision = revisionClock.current;
            const operation = {type: 'context.version.restore' as const, contextId: id, version, timestamp: new Date().toISOString()};
            const preview = await projectService.previewContext({
              kind: 'restore',
              contextId: id,
              version,
              timestamp: operation.timestamp,
            });
            if (!canAdopt() || revisionClock.current !== refreshedRevision || latestWorkspace.current !== refreshed.workspace)
              throw Error('项目或输入已变化，草稿仍然保留，请重新操作。');
            if (!canAdopt() || revisionClock.current !== refreshedRevision) throw Error('项目或输入已变化，草稿仍然保留，请重新操作。');
            if (preview.summary.kind !== 'restore') throw Error('专题预览不可用');
            if (!preview.summary.canCommit) throw Error(preview.summary.blockers.join('；'));
            contextRestorePlans.current.set(preview.summary.previewSha256, preview);
            return {
              operation: {...operation, expectedPreviewSha256: preview.summary.previewSha256},
              mappingGroups: preview.summary.mappingGroups,
            };
          }}
          onConfirmRestore={async (operation) => {
            const target = JSON.stringify([draftSession, operation.contextId, 'context', ws.view.id]),
              failures = liveFailures.current,
              initial = latestWorkspace.current,
              initialRevision = revisionClock.current;
            restoringContext.current = {session: draftSession, target};
            setRestoreWriting(true);
            try {
              await liveQueue.current;
              if (liveFailures.current !== failures) throw Error('先前输入尚未生效，请先处理后重新预览恢复。');
              const current = latestWorkspace.current;
              if (!current || contextRestoreTarget.current !== target || draftSession !== currentSession())
                throw Error('项目或专题已变化，请重新选择版本。');
              if (hasContextRestoreDraft(draftSession)) throw Error('请先处理尚未生效的输入，草稿仍然保留。');
              if (initial && revisionClock.current !== initialRevision) {
                const before = await materializeWorkspace(initial),
                  after = await materializeWorkspace(current);
                if (!sameValue(before, after) || current !== latestWorkspace.current) throw new ContextRestoreConflict();
              }
              const draftRevision = draftClock.current,
                canCommit = () =>
                  contextRestoreTarget.current === target &&
                  draftSession === currentSession() &&
                  draftClock.current === draftRevision &&
                  !hasContextRestoreDraft(draftSession);
              const plan = operation.expectedPreviewSha256 && contextRestorePlans.current.get(operation.expectedPreviewSha256);
              if (
                !plan ||
                plan.intent?.context.kind !== 'restore' ||
                plan.intent.context.contextId !== operation.contextId ||
                plan.intent.context.version !== operation.version ||
                plan.intent.context.timestamp !== operation.timestamp
              )
                throw new ContextRestoreConflict();
              try {
                await submitEdit(current, {commit: () => projectService.commitContext(plan), changes: [operation], canCommit});
                contextRestorePlans.current.delete(operation.expectedPreviewSha256!);
                setQueuedRestoreChoice((value) => value && {...value, ready: true});
              } catch (error) {
                if (error instanceof Error && error.message.startsWith('已提交')) throw error;
                if (!canCommit()) throw Error('项目或输入已变化，草稿仍然保留，请重新操作。');
                if (isContextRestoreConflict(error)) throw new ContextRestoreConflict();
                throw Error('专题恢复未完成，请检查后重试。');
              }
            } finally {
              restoringContext.current = undefined;
              setRestoreWriting(false);
            }
          }}
          onLive={queueContextEdit}
          inputSession={draftSession}
          inputChannel={contextInputs}
          pinInputChannel={pinInputs}
          requestedPin={requestedPin}
          inputRevision={liveInputRevision}
          onInputStateChange={refreshLiveInputs}
          onLivePin={queueContextPin}
          canUndo={canPanelUndo}
          canRedo={canPanelRedo}
          onHistory={async (direction) => {
            await liveQueue.current;
            const current = latestWorkspace.current;
            if (!current) throw Error('工作区不可用');
            await submitEdit(current, {action: {kind: direction}});
          }}
          onDraftChange={reportContextDraft}
          onDraftInput={touchEditorDraft}
          onReplaceDraft={(dirty, action, target) => {
            const session = draftSession,
              failures = liveFailures.current;
            const go = () => {
              if (session === currentSession())
                requestDraftAction(
                  {kind: 'context', session, contextId: target ?? contextId},
                  dirty || contextDraftDirtyRef.current || liveFailures.current !== failures,
                  'reload',
                  () => {
                    if ((dirty || contextDraftDirtyRef.current) && !historyOutcome) {
                      recovery.current.context = undefined;
                      resumedContext.current = undefined;
                    }
                    action();
                  },
                );
            };
            if (restoringContext.current) go();
            else if (livePendingRef.current) void liveQueue.current.then(go);
            else go();
          }}
          onFocus={focusContextMember}
          onExplore={(id, activity) => {
            setUnitScope(undefined);
            setUnitTrail([]);
            if (authoredConfig || !contextPolicy) focusContextMember(id);
            else exploreContextMember(id, activity);
          }}
          onExploreSection={exploreSection}
          scopedSectionId={scopedSection?.id}
          selectedId={selected}
          onFollowSectionRecord={followSectionRecord}
          onReturnSection={unitTrail.length ? returnToPreviousSection : undefined}
          onClearSection={() => {
            setUnitScope(undefined);
            setUnitTrail([]);
          }}
          onReturnEntry={contextEntry?.scope === viewScopeId ? () => returnToContextEntry() : undefined}
          authoredLocations={
            authoredConfig
              ? (authoredCanvas.scene?.graph.nodes.flatMap((node) => {
                  if (!node.entityId || !('nodeDisplayId' in node)) return [];
                  const display = authoredConfig.nodeDisplays.find((item) => item.id === node.nodeDisplayId);
                  const layer = display && authoredConfig.layers.find((item) => item.id === display.layerId && item.visible);
                  return display && layer
                    ? [{recordId: node.entityId, renderId: node.renderId, label: `${layer.name} · ${layerContents.get(layer.id)?.nodeLabels().get(display.id)}`}]
                    : [];
                }) ?? [])
              : undefined
          }
          onLocateDisplay={(recordId, renderId) => {
            if (!spatialControls.current?.locate(recordId, renderId, undefined, {visibleOnly: true})) {
              setNotice('此显示当前无法定位，画布保持原位。');
              return;
            }
            selectCanvasRecord(recordId, renderId);
          }}
          onLayout={async (intent) => {
            const session = draftSession,
              target = JSON.stringify([session, intent.contextId, 'context', intent.viewId]);
            await liveQueue.current;
            const current = latestWorkspace.current,
              revision = draftClock.current;
            const valid = () =>
              session === currentSession() &&
              contextRestoreTarget.current === target &&
              latestWorkspace.current === current &&
              draftClock.current === revision &&
              !hasContextRestoreDraft(session);
            if (!current || !valid()) throw Error('项目、专题或输入已变化，请重新操作。');
            const plan = await projectService.previewContext({kind: 'layout', layout: intent});
            if (!valid()) throw Error('项目、专题或输入已变化，请重新操作。');
            if (!plan.unchanged) await submitEdit(current, {commit: () => projectService.commitContext(plan), canCommit: valid});
          }}
        />
      )}
    </>
  );
}
