import type {GraphDeletion} from '../../../../../packages/workspace-commands/src/index.js';
import {roleLabel} from '../../../../../packages/presentation-engine/src/role-label.js';
import {referenceText} from '../../record-labels';
import {ProjectEditOutcomeError} from '../../project-service';
import {editFailureMessage} from '../project/failures';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {ConnectionStyle} from '../layers/useConnectionStyle';
import type {LayerChanges} from '../layers/createLayerChanges';

type Inputs =
  Pick<WorkbenchState, 'deletion' | 'session' | 'catalog' | 'live' | 'selection' | 'lineSelection' | 'feedback'> &
  Pick<WorkspaceModel, 'history' | 'catalogLabels' | 'views'> &
  Pick<EditOperations, 'inspectLine'> &
  {connectionStyle: ConnectionStyle; layerChanges: LayerChanges};

export function createRemoval({
  deletion: {deletePrompt, deleteBusy, selectionDelete, setDeletePrompt, setDeleteBusy},
  session: {ws, cacheKeyRef, revisionClock, latestWorkspace, currentSession, draftSession},
  catalog: {editorData},
  live: {liveInputs},
  selection: {selected, replaceSelection},
  lineSelection: {selectedRelationId, clearRelationSelection, removingBranch},
  feedback: {setNotice},
  history: {writingWorkspace, projectService, submitEdit},
  catalogLabels: {referenceRecordNames},
  views: {authoredConfig},
  inspectLine: {relationName},
  connectionStyle: {activeLine},
  layerChanges: {commitLayerAction},
}: Inputs) {
  async function optionallyDelete(operation: GraphDeletion, label: string) {
    type Prompt = NonNullable<typeof deletePrompt>;
    if (!ws || writingWorkspace.current || deleteBusy || deletePrompt || selectionDelete) return;
    const request = {operation, label: operation.type === 'record.delete' && label === operation.id ? '未命名节点' : label};
    const pending = {...request, pending: true};
    const current = ws,
      key = cacheKeyRef.current,
      revision = revisionClock.current;
    setDeletePrompt(pending);
    const finish = (result: Prompt) => setDeletePrompt((open) => (open === pending ? result : open));
    try {
      if (operation.type === 'relation.delete') {
        const preview = await projectService.previewDeletion('relation', {
          type: 'relation.delete-with-displays',
          id: operation.id,
          expectedRelationRevision: operation.expectedRevision ?? 0,
        });
        if (latestWorkspace.current !== current || cacheKeyRef.current !== key || revisionClock.current !== revision)
          throw Error('工作区已变化，请重新预览。');
        const reasons = preview.blockers.map((blocker) =>
          blocker.kind === 'graph-reference' || blocker.kind === 'resource-reference' || blocker.kind === 'archived-reference'
            ? '其他数据仍引用此关系，请先处理相关引用。'
            : blocker.kind === 'stale-preview' || blocker.kind === 'stale-revision'
              ? '工作区已变化，请重新预览。'
              : '关联数据中存在无法安全处理的内容。',
        );
        finish({
          ...request,
          relationPreview: preview,
          key,
          revision,
          blockingReasons: reasons,
          ...(!preview.canCommit
            ? {error: '现有数据阻止删除，请先处理下列影响。', detail: JSON.stringify(preview.blockers, null, 2)}
            : {}),
        });
      } else if (operation.type === 'record.delete') {
        const preview = await projectService.previewDeletion('record', {
          type: 'record.delete-linked',
          id: operation.id,
          expectedRevision: operation.expectedRevision,
        });
        if (latestWorkspace.current !== current || cacheKeyRef.current !== key || revisionClock.current !== revision)
          throw Error('工作区已变化，请重新预览。');
        const recordName = (id: string) => {
          const name = referenceRecordNames.get(id);
          return !name ? '找不到原节点' : name === id ? '未命名节点' : name;
        };
        const {snapshot: graph, recordTypes, relationTypes} = editorData(current);
        const relationLabel = (id: string) => {
          if (!graph.relations.has(id)) return '找不到原关系';
          const name = relationName(id);
          return name === id ? '未命名关系' : name;
        };
        const fieldName = (kind: 'record' | 'relation', id: string, fieldId: string) => {
          const owner = kind === 'record' ? graph.records.get(id) : graph.relations.get(id);
          const type = owner && (kind === 'record' ? recordTypes.get(owner.typeId) : relationTypes.get(owner.typeId));
          const name = referenceText(type?.fields.find((field) => field.id === fieldId)?.label);
          return name && name !== fieldId ? name : '未命名字段';
        };
        const refs = [...preview.fieldReferences, ...preview.blockers.filter((item) => item.kind === 'field-reference')];
        const names = {
          records: Object.fromEntries([...graph.records.keys()].map((id) => [id, recordName(id)])),
          relations: Object.fromEntries([...graph.relations.keys()].map((id) => [id, relationLabel(id)])),
          sources: Object.fromEntries(
            [...graph.sources.values()].map((source) => {
              const name = referenceText(source.title);
              return [source.id, name && name !== source.id ? name : '未命名来源'];
            }),
          ),
          fields: Object.fromEntries(
            refs.map((item) => [
              JSON.stringify([item.ownerKind, item.ownerId, item.fieldId]),
              fieldName(item.ownerKind, item.ownerId, item.fieldId),
            ]),
          ),
        };
        const describeRole = (relationId: string, role: string) => {
          const relation = graph.relations.get(relationId);
          const definition = relation && relationTypes.get(relation.typeId)?.roles[role];
          const label = referenceText(definition?.label);
          return label && label !== role
            ? label
            : ['source', 'target', 'sender', 'recipient', 'author'].includes(role)
              ? roleLabel(role)
              : '未命名角色';
        };
        const relationDetails = Object.fromEntries(
          preview.relations.map((effect) => {
            const relation = graph.relations.get(effect.relationId);
            const type = relation && relationTypes.get(relation.typeId);
            const describe = (role: string) => describeRole(effect.relationId, role);
            const missingRoles =
              relation && type
                ? Object.entries(type.roles)
                    .filter(([role, rule]) => (relation.roles[role] ?? []).filter((id) => id !== operation.id).length < rule.min)
                    .map(([role]) => describe(role))
                : [];
            return [
              effect.relationId,
              {label: relationLabel(effect.relationId), removedRoles: effect.removedRoles.map(describe), missingRoles},
            ];
          }),
        );
        const blockingReasons = preview.blockers.map((blocker) => {
          switch (blocker.kind) {
            case 'role-cardinality':
              return `关系「${relationLabel(blocker.relationId)}」的「${describeRole(blocker.relationId, blocker.role)}」角色需要更多参与者。`;
            case 'ambiguous-relation-shape':
              return `关系「${relationLabel(blocker.relationId)}」的参与方式无法安全判断。`;
            case 'field-reference':
              return `${blocker.ownerKind === 'record' ? '节点' : '关系'}「${blocker.ownerKind === 'record' ? recordName(blocker.ownerId) : relationLabel(blocker.ownerId)}」的必填字段「${fieldName(blocker.ownerKind, blocker.ownerId, blocker.fieldId)}」仍引用该节点。`;
            case 'citation-target':
              return '一条引文仍引用受影响的内容。';
            case 'citation-identity':
              return '一条引文的身份无法安全确认。';
            case 'opaque-resource':
              return '扩展数据中存在无法安全处理的引用。';
            case 'resource-reference':
              return '工作区中的关联数据无法安全处理，请查看技术信息。';
          }
        });
        finish({
          ...request,
          preview,
          key,
          revision,
          relationDetails,
          blockingReasons,
          names,
          ...(!preview.canCommit
            ? {error: '现有数据阻止删除，请先处理下列影响。', detail: JSON.stringify(preview.blockers, null, 2)}
            : {}),
        });
      } else finish({...request, error: '无法预览此删除操作。'});
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      finish({...request, error: detail.includes('工作区已变化') ? detail : '无法生成删除预览，请检查工作区后重试。', detail});
    }
  }
  async function confirmDeletion() {
    if (!ws || !deletePrompt || deletePrompt.pending || deletePrompt.error || deleteBusy || writingWorkspace.current) return;
    const {operation, label} = deletePrompt;
    setDeleteBusy(true);
    try {
      if (deletePrompt.relationPreview || deletePrompt.preview) {
        const current = latestWorkspace.current;
        await liveInputs.idle();
        if (
          cacheKeyRef.current !== deletePrompt.key ||
          revisionClock.current !== deletePrompt.revision ||
          !current ||
          latestWorkspace.current !== current ||
          writingWorkspace.current
        )
          throw Error('工作区已变化，请重新预览。');
        const session = currentSession();
        if (liveInputs.hasUnprocessed(session)) throw Error('请先核对并处理已接受的输入。');
        const plan = (deletePrompt.relationPreview ?? deletePrompt.preview)!;
        await submitEdit(current, {
          commit: () => projectService.commitDeletion(plan),
          canCommit: () => revisionClock.current === deletePrompt.revision,
        });
        setDeletePrompt(undefined);
        if (operation.type === 'record.delete' && selected === operation.id) replaceSelection([]);
        if (operation.type === 'relation.delete' && selectedRelationId === operation.id) clearRelationSelection();
        setNotice(`已删除「${label}」的共享${operation.type === 'record.delete' ? '记录' : '关系'}及其各处显示，可撤销。`);
        return;
      }
      throw Error('请重新生成删除预览。');
    } catch (error) {
      setDeletePrompt({
        ...deletePrompt,
        error:
          error instanceof ProjectEditOutcomeError
            ? error.message
            : deletePrompt.preview || deletePrompt.relationPreview
              ? '工作区已变化或删除未能完成，请重新预览。'
              : error instanceof Error
                ? error.message
                : String(error),
        ...(deletePrompt.preview || deletePrompt.relationPreview ? {detail: error instanceof Error ? error.message : String(error)} : {}),
      });
    } finally {
      setDeleteBusy(false);
    }
  }
  async function removeSelectedBranch() {
    if (!ws || !authoredConfig || !activeLine || removingBranch !== activeLine.renderId) return;
    try {
      await commitLayerAction(
        {type: 'remove-branch', displayId: activeLine.displayId, branchId: activeLine.branchId},
        authoredConfig,
        ws.view.id,
        draftSession,
        ws,
      );
      clearRelationSelection();
      setNotice('已移除此关系分支，可在图层编辑中撤销。');
    } catch (error) {
      setNotice(editFailureMessage(error, `分支未移除。${String(error)}`));
    }
  }

  return {optionallyDelete, confirmDeletion, removeSelectedBranch};
}
