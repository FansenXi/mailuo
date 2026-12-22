import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {parseFieldValue, FieldInput} from '../../EditorFields';
import {RecordFusionPanel} from '../../RecordFusionPanel';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {WorkspaceActions} from '../useWorkspaceActions';

type Inputs =
  Pick<WorkbenchState, 'fusion' | 'session' | 'selection' | 'live' | 'searchForm' | 'feedback'> &
  Pick<WorkspaceModel, 'history'> &
  Pick<WorkspaceActions, 'availability'>;

export function FusionDialog({
  fusion: {fusionSelection, setFusionSelection, setFusionDraftDirty},
  session: {currentSession, latestWorkspace, revisionClock},
  selection: {canvasSelectionRef, replaceSelection},
  live: {liveQueue, liveInputs},
  searchForm: {setSearchPicked, setActiveBatch, setBatchFieldKeys},
  feedback: {setNotice},
  history: {projectService, writingWorkspace, submitEdit},
  availability: {hasContextRestoreDraft},
}: Inputs) {
  return (
    <>
      {fusionSelection &&
        (() => {
          const stillCurrent = () =>
            fusionSelection.session === currentSession() &&
            latestWorkspace.current?.view.id === fusionSelection.viewId &&
            revisionClock.current === fusionSelection.revision &&
            sameValue(canvasSelectionRef.current, fusionSelection.items);
          return (
            <RecordFusionPanel
              key={JSON.stringify([fusionSelection.session, fusionSelection.viewId, fusionSelection.items])}
              stale={!stillCurrent()}
              separated={fusionSelection.separated}
              revision={fusionSelection.revision}
              view={fusionSelection.view}
              nodes={fusionSelection.nodes}
              records={fusionSelection.records}
              types={fusionSelection.types}
              snapshot={fusionSelection.snapshot}
              appearances={fusionSelection.appearances}
              relationTypes={fusionSelection.relationTypes}
              labelField={fusionSelection.labelField}
              recordName={(id) => fusionSelection.recordNames.get(id) ?? '未命名对象'}
              sourceName={(id) => fusionSelection.sourceNames.get(id) ?? `找不到来源（${id}）`}
              relationName={(id) => fusionSelection.relationNames.get(id) ?? '找不到关系'}
              roleName={(id, role) => fusionSelection.roleNames.get(JSON.stringify([id, role])) ?? '未命名角色'}
              viewName={(id) => fusionSelection.viewNames.get(id) ?? '未命名视图'}
              renderField={(field, value, onChange) => (
                <FieldInput
                  field={field}
                  value={value}
                  onChange={onChange}
                  references={
                    field.dataType === 'source-reference-list'
                      ? fusionSelection.references['source-reference']
                      : field.dataType === 'source-reference' || field.dataType === 'record-reference'
                        ? fusionSelection.references[field.dataType]
                        : undefined
                  }
                />
              )}
              parse={parseFieldValue}
              onPreview={async (operation) => {
                await liveQueue.current;
                if (!stillCurrent() || hasContextRestoreDraft(fusionSelection.session))
                  throw Error('项目、选择或输入已变化，请重新选择。');
                const result = await projectService.previewFusion(operation);
                if (!stillCurrent()) throw Error('选择已变化，请重新选择。');
                return result;
              }}
              onCommit={async (operation, preview) => {
                await liveQueue.current;
                const current = latestWorkspace.current;
                if (!current || !stillCurrent() || hasContextRestoreDraft(fusionSelection.session))
                  throw Error('项目、选择或输入已变化，请重新预览。');
                await liveInputs.idle();
                if (liveInputs.hasUnprocessed(fusionSelection.session) || writingWorkspace.current || !stillCurrent())
                  throw Error('请先核对并处理已接受的输入。');
                await submitEdit(current, {commit: () => projectService.commitFusion(preview), canCommit: stillCurrent});
                const chosen = fusionSelection.items.find((item) => item.nodeDisplayId === operation.keepDisplayId)!;
                const next = {...chosen, recordId: operation.keepRecordId};
                replaceSelection([next]);
                setSearchPicked([]);
                setActiveBatch(undefined);
                setBatchFieldKeys([]);
                setFusionSelection(undefined);
                setFusionDraftDirty(false);
                setNotice('已融合对象，可撤销。');
              }}
              onSeparate={async (separate) => {
                await liveQueue.current;
                const current = latestWorkspace.current;
                if (!current || !stillCurrent()) throw Error('项目或选择已变化，请重新选择。');
                await submitEdit(current, {
                  action: {
                    kind: 'edit',
                    operations: [
                      {type: 'record.separation.set', recordIds: fusionSelection.items.map((item) => item.recordId), separate},
                    ],
                  },
                  canCommit: stillCurrent,
                });
                setFusionSelection((previous) =>
                  previous === fusionSelection ? {...previous, revision: revisionClock.current, separated: separate} : previous,
                );
                setNotice(separate ? '已设为不同对象，可撤销；比较输入仍保留。' : '已取消保持分开，可撤销；比较输入仍保留。');
              }}
              onDraftChange={() => setFusionDraftDirty(true)}
              onClose={() => {
                setFusionSelection(undefined);
                setFusionDraftDirty(false);
              }}
            />
          );
        })()}
    </>
  );
}
