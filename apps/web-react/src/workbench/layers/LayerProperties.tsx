import {moveRelationEvidence} from '../../move-evidence-preview';
import {AuthoredLayerEditor} from '../../AuthoredLayerEditor';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {WorkspaceActions} from '../useWorkspaceActions';

type Inputs =
  Pick<WorkbenchState, 'layers' | 'session' | 'catalog' | 'live' | 'feedback' | 'drafts'> &
  Pick<WorkspaceModel, 'scene' | 'views' | 'history' | 'catalogLabels'> &
  Pick<EditOperations, 'positionInput' | 'viewInput' | 'inspectLine'> &
  Pick<WorkspaceActions, 'layerChanges' | 'lineOptions'>;

export function LayerProperties({
  layers: {
    layerEditorOpen, initialLayerPreview, layerEditor, confirmManualLayout, setLayerHistoryDraft,
    setLayerOtherHistoryDraft, setLayerPositionOtherDraft, setLayerUntrackedDraft, setLayerEditor
  },
  session: {
    ws, draftSession, workspaceCacheKey, projectSessionId, latestWorkspace, cacheKeyRef, projectWriteContext
  },
  catalog: {snapshot},
  live: {invalidLayerNames, invalidPositionValues, liveInputRevision},
  feedback: {setNotice},
  drafts: {touchEditorDraft},
  scene: {projection},
  views: {authoredView, viewScopeId, authoringLayer},
  history: {projectService, submitEdit, canPanelUndo, canPanelRedo, historyOutcome},
  catalogLabels: {
    fieldReferences, relationTypes, canvasRoleName, referenceRecordNames, workspaceCitations,
    referenceSourceNames
  },
  positionInput: {queuePosition},
  viewInput: {queueViewEdit},
  inspectLine: {relationName},
  layerChanges: {commitLayerAction, restoreLayerHistory},
  lineOptions: {relationReferences},
}: Inputs) {
  return (
    <>
      {layerEditorOpen &&
        ws &&
        snapshot &&
        projection &&
        (authoredView?.status !== 'absent' || initialLayerPreview?.scope === viewScopeId) && (
          <AuthoredLayerEditor
            key={viewScopeId}
            view={ws.view}
            snapshot={snapshot}
            projection={projection}
            initialDisplay={initialLayerPreview?.config}
            initialLayerId={authoringLayer?.id}
            focusReference={layerEditor?.focusReference}
            focusNewLayerName={layerEditor?.focusName}
            initialRecordId={layerEditor?.recordId}
            onAction={(action, initial) => commitLayerAction(action, initial, ws.view.id, draftSession, ws)}
            onPreviewRemoval={async (id, config) => {
              const result = await projectService.previewViewAction({kind: 'remove-layer', viewId: ws.view.id, layerId: id, config});
              if (!result.removal) throw Error('无法预览图层删除');
              return {blockers: result.blockers ?? [], removal: result.removal};
            }}
            nameDrafts={invalidLayerNames}
            nameDraftKey={(id) => JSON.stringify([draftSession, ws.view.id, id])}
            positionDrafts={invalidPositionValues}
            positionDraftKey={(display) => JSON.stringify([draftSession, ws.view.id, display.entityId, display.id])}
            onPosition={(display, position, group, cancel, axis, input) =>
              queuePosition(position, group, cancel, ws.view.id, display.entityId, display.id, axis, input)
            }
            onUnfix={(display) =>
              queueViewEdit({
                viewId: ws.view.id,
                operations: [
                  {
                    type: 'view.edit',
                    viewId: ws.view.id,
                    operations: [{type: 'node-displays.position', layerId: display.layerId, items: [{id: display.id, position: null}]}],
                  },
                ],
              })
            }
            onReorderLayer={(layerId, index) =>
              queueViewEdit({
                viewId: ws.view.id,
                operations: [{type: 'view.edit', viewId: ws.view.id, operations: [{type: 'layer.move', id: layerId, index}]}],
              })
            }
            onRenameLayer={(_layerId, _name, _group, cancel, input) =>
              input ? queueViewEdit({input, cancel}) : Promise.reject(Error('图层输入已失效，请重新编辑。'))
            }
            recordOptions={fieldReferences['record-reference']}
            relationOptions={relationReferences()}
            relationTypes={relationTypes}
            roleName={canvasRoleName}
            recordName={(id) => referenceRecordNames.get(id) ?? '找不到原记录'}
            relationName={relationName}
            relationEvidence={(id) => {
              const relation = snapshot.relations.get(id);
              return relation
                ? moveRelationEvidence({
                    relation,
                    type: relationTypes.find((type) => type.id === relation.typeId),
                    contexts: ws.contexts ?? [],
                    citations: workspaceCitations?.evidence ? [...workspaceCitations.evidence.citations.values()] : undefined,
                    citationError: workspaceCitations?.error,
                    sourceName: (sourceId) => referenceSourceNames.get(sourceId),
                  })
                : undefined;
            }}
            revisionToken={JSON.stringify([workspaceCacheKey, projectSessionId, projectService.historyState()?.revision])}
            onMove={async (operation, expectedToken) => {
              const current = latestWorkspace.current;
              if (
                !current ||
                current.view.id !== ws.view.id ||
                JSON.stringify([cacheKeyRef.current, projectWriteContext.current.sessionId, projectService.historyState()?.revision]) !==
                  expectedToken
              )
                throw Error('工作区已变化，请重新预览移动；输入内容仍然保留。');
              try {
                const plan = await projectService.previewDisplayMove(current.view.id, operation);
                if (plan.unchanged) return;
                const accepted = await confirmManualLayout(plan.requiresConfirmation);
                if (!accepted) throw Error('已取消移动');
                await submitEdit(current, {commit: () => projectService.commitDisplayMove(plan, accepted)});
              } catch (error) {
                if (/stale|baseline changed|其他标签页|缓存已变化/i.test(String(error)))
                  throw Error('工作区已变化，请重新预览移动；输入内容仍然保留。');
                throw error;
              }
              setNotice('已移动节点显示，可撤销。');
            }}
            canUndo={canPanelUndo}
            canRedo={canPanelRedo}
            onDraftChange={setLayerHistoryDraft}
            onOtherDraftChange={setLayerOtherHistoryDraft}
            onPositionOtherDraftChange={setLayerPositionOtherDraft}
            onUntrackedDraftChange={setLayerUntrackedDraft}
            onDraftInput={touchEditorDraft}
            outcomePending={historyOutcome?.session === draftSession}
            inputRevision={liveInputRevision}
            onHistory={restoreLayerHistory}
            onPreviewMove={async (operation, expectedToken) => {
              const current = latestWorkspace.current;
              if (
                !current ||
                JSON.stringify([cacheKeyRef.current, projectWriteContext.current.sessionId, projectService.historyState()?.revision]) !==
                  expectedToken
              )
                throw Error('工作区已变化，请重新预览移动；输入内容仍然保留。');
              const result = await projectService.previewViewAction({kind: 'move-display', viewId: current.view.id, operation});
              if (!result.move) throw Error('无法预览移动。');
              return result.move;
            }}
            onClose={() => setLayerEditor(undefined)}
          />
        )}
    </>
  );
}
