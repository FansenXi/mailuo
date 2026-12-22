import {EditButton} from '../../EditButton';
import {readExchange} from '../../workspace';
import {roleLabel} from '../../../../../packages/presentation-engine/src/role-label.js';
import {deletionCitationSummary} from '../../record-labels';
import {inspectAuthoredDisplay} from '../../../../../packages/view-engine/src/index.js';
import {DisplayRemovalSummary, RecordTopicImpact, RecordRelationImpact} from '../../DisplayRemovalSummary';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {WorkspaceActions} from '../useWorkspaceActions';

type Inputs =
  Pick<WorkbenchState, 'deletion' | 'catalog' | 'session'> &
  Pick<WorkspaceModel, 'catalogLabels' | 'views'> &
  Pick<EditOperations, 'removeSelection' | 'inspectLine'> &
  Pick<WorkspaceActions, 'removal'>;

export function DeletionDialogs({
  deletion: {
    selectionDelete, selectionConfirmation, deletePrompt, deletionConfirmation, deleteBusy, setDeletePrompt
  },
  catalog: {snapshot, panelData},
  session: {ws},
  catalogLabels: {referenceRecordNames, relationTypeName, canvasRoleName, referenceSourceNames},
  views: {layerName, authoredConfig, availableViews},
  removeSelection: {cancelSelectionDelete, confirmSelectionDelete},
  inspectLine: {isGrouped, relationName},
  removal: {confirmDeletion},
}: Inputs) {
  return (
    <>
      {selectionDelete && (
        <section
          ref={selectionConfirmation}
          tabIndex={-1}
          className="graph-deletion-confirm"
          role="dialog"
          aria-label="选区删除预览"
          onKeyDown={(event) => {
            if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
              event.stopPropagation();
              cancelSelectionDelete();
            }
          }}
        >
          <h2>{selectionDelete.mode === 'display' ? '仅从图层移除' : '删除选中记录'}</h2>
          <div className="graph-deletion-impact">
            {selectionDelete.displayIds.length > 1 && (
              <p>
                选择了 {selectionDelete.displayIds.length} 处显示、{selectionDelete.recordIds.length} 条不同的记录。
              </p>
            )}
            {selectionDelete.pending === 'preview' ? (
              <p>正在检查影响…</p>
            ) : selectionDelete.displayPreview ? (
              <>
                <ul>
                  {selectionDelete.displayPreview.nodes.map((node) => (
                    <li key={node.id}>
                      {referenceRecordNames.get(node.entityId) ?? '未命名节点'} · {layerName(node.layerId)}
                    </li>
                  ))}
                </ul>
                <DisplayRemovalSummary impact={selectionDelete.displayPreview} config={authoredConfig} names={referenceRecordNames} />
                {!!selectionDelete.displayPreview.branches.length && (
                  <ul>
                    {selectionDelete.displayPreview.branches.map(({displayId, branchId, relationId, layerId}) => {
                      const display = authoredConfig?.relationDisplays.find(
                        (item) => item.id === displayId && item.relationId === relationId,
                      );
                      const branch = display?.branches.find((item) => item.id === branchId);
                      const semantic = snapshot?.relations
                        .get(relationId)
                        ?.mailuoSemantics?.items.find((item) => item.id === branch?.semanticId);
                      const name =
                        semantic && isGrouped(relationId) ? relationTypeName(semantic.relationTypeId) : relationName(relationId);
                      const role = branch ? canvasRoleName(relationId, branch.role, branch.semanticId) : '找不到原分支';
                      return (
                        <li key={JSON.stringify([displayId, branchId])}>
                          {name} · {layerName(layerId)} · {role}
                        </li>
                      );
                    })}
                  </ul>
                )}
                {!!selectionDelete.displayPreview.transitions.length && (
                  <ul aria-label="将移除的层间对应">
                    {selectionDelete.displayPreview.transitions.map((route) => {
                      const label = (id: string) => {
                        const node = authoredConfig?.nodeDisplays.find((item) => item.id === id);
                        return node
                          ? `${referenceRecordNames.get(node.entityId) ?? '未命名节点'} · ${layerName(node.layerId)}`
                          : '找不到原显示';
                      };
                      return (
                        <li key={route.id}>
                          {label(route.upperNodeDisplayId)} ↔ {label(route.lowerNodeDisplayId)}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </>
            ) : selectionDelete.sharedPreview ? (
              <>
                <p>将删除 {selectionDelete.recordIds.length} 条记录及其各处显示。已有来源和未删除节点保留。</p>
                <RecordTopicImpact
                  views={availableViews}
                  names={referenceRecordNames}
                  previews={[...selectionDelete.sharedPreview.deletions, ...selectionDelete.sharedPreview.blockedDeletions]}
                />
                {[...selectionDelete.sharedPreview.deletions, ...selectionDelete.sharedPreview.blockedDeletions].map((item, index) => (
                  <div key={item.recordId + index}>
                    <p>
                      {referenceRecordNames.get(item.recordId) ?? '未命名节点'}：
                      {item.views.reduce((sum, view) => sum + view.nodes.length, 0)} 处显示；
                      {item.relations.filter((relation) => relation.action === 'delete').length} 条二元关系删除，
                      {item.relations.filter((relation) => relation.action === 'update').length} 条多角色关系更新并可能待补全。
                    </p>
                    {item.views.map((view) => (
                      <p key={view.viewId}>
                        {view.label === view.viewId ? '未命名视图' : view.label}：
                        {view.nodes.map((node) => (node.layerName === node.layerId ? '未命名图层' : node.layerName)).join('、') ||
                          '无节点显示'}
                        ；{view.branches.length} 条分支、{view.transitionIds.length} 组对应。
                      </p>
                    ))}
                    {item.relations.map((relation) => {
                      const entity = snapshot?.relations.get(relation.relationId),
                        type = entity && panelData?.relationTypes.get(entity.typeId);
                      const missing =
                        entity && type
                          ? Object.entries(type.roles)
                              .filter(
                                ([role, rule]) =>
                                  (entity.roles[role] ?? []).filter((id) => !selectionDelete.recordIds.includes(id)).length < rule.min,
                              )
                              .map(([role]) => roleLabel(role, type.roles[role]?.label))
                          : [];
                      return (
                        <p key={relation.relationId}>
                          {relationName(relation.relationId)}：
                          {relation.action === 'delete'
                            ? '删除'
                            : relation.action === 'update'
                              ? `更新参与者${missing.length ? `，${missing.join('、')}待补全` : ''}`
                              : '无法安全判断'}
                          。
                        </p>
                      );
                    })}
                    {!!item.citations.length && (
                      <p>
                        移除 {item.citations.length} 条直接引文：
                        {item.citations
                          .map((citation) =>
                            deletionCitationSummary(
                              citation.citation,
                              readExchange(ws?.exchangeState)?.sourceVersions,
                              referenceSourceNames,
                            ),
                          )
                          .join('；')}
                        。
                      </p>
                    )}
                    {!!item.fieldSources.length && (
                      <p>
                        移除资料与文献的关联：
                        {item.fieldSources
                          .map(
                            (entry) =>
                              `${panelData?.recordTypes.get(snapshot!.records.get(item.recordId)?.typeId ?? '')?.fields.find((field) => field.id === entry.fieldId)?.label ?? entry.fieldId}（${entry.sourceIds.map((id) => referenceSourceNames.get(id) ?? `找不到来源：${id}`).join('、')}）`,
                          )
                          .join('；')}
                        。
                      </p>
                    )}
                    {!!item.preservedSources.length && (
                      <p>
                        保留来源：{item.preservedSources.map((source) => referenceSourceNames.get(source.id) ?? '未命名来源').join('、')}
                        。
                      </p>
                    )}
                    {!!item.missingSourceIds.length && <p>找不到来源：{item.missingSourceIds.join('、')}。</p>}
                    {item.blockers.map((blocker, n) => (
                      <p role="alert" key={n}>
                        {blocker.kind === 'field-reference'
                          ? '其他节点或关系的必填字段仍引用该节点。'
                          : blocker.kind === 'resource-reference'
                            ? '研究语境或其他资料仍有引用。'
                            : blocker.kind === 'opaque-resource'
                              ? '扩展数据中仍有无法安全处理的引用。'
                              : '关联数据存在无法安全处理的引用或角色约束。'}
                      </p>
                    ))}
                  </div>
                ))}
                {!selectionDelete.sharedPreview.canCommit && <p role="alert">关联数据阻止整批删除；没有内容被修改。</p>}
              </>
            ) : null}
            {selectionDelete.error && <p role="alert">{selectionDelete.error}</p>}
          </div>
          <div>
            {/* Keep the reviewed scope and the invoking button mounted while its request is in flight. */}
            {selectionDelete.pending !== 'preview' &&
              !selectionDelete.error &&
              (selectionDelete.displayPreview || selectionDelete.sharedPreview?.canCommit) && (
                <EditButton
                  type="button"
                  className="zoom-chip destructive-action"
                  aria-disabled={selectionDelete.pending === 'commit' || undefined}
                  onAction={confirmSelectionDelete}
                >
                  确认{selectionDelete.mode === 'display' ? '移除显示' : '删除节点'}
                </EditButton>
              )}{' '}
            <button type="button" className="zoom-chip" disabled={selectionDelete.pending === 'commit'} onClick={cancelSelectionDelete}>
              取消
            </button>
          </div>
        </section>
      )}
      {deletePrompt && (
        <section
          ref={deletionConfirmation}
          tabIndex={-1}
          className="graph-deletion-confirm"
          aria-label="删除确认"
          onKeyDown={(event) => {
            if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
              event.stopPropagation();
              if (!deleteBusy) setDeletePrompt(undefined);
            }
          }}
        >
          <h2>删除「{deletePrompt.label}」</h2>
          <div className="graph-deletion-impact">
            {deletePrompt.pending ? (
              <p>正在准备删除影响预览…</p>
            ) : deletePrompt.relationPreview ? (
              <>
                <p>删除共享关系及其全部显示；参与节点和已有来源保留，删除后可以撤销。</p>
                <p>
                  将移除 {deletePrompt.relationPreview.displays.length} 处关系显示和 {deletePrompt.relationPreview.citationIds.length}{' '}
                  条直接引文。
                </p>
                <ul>
                  {deletePrompt.relationPreview.displays.map((display) => {
                    const target = ws?.viewEditors.find((editor) => editor.view.id === display.viewId)?.view,
                      inspected = target && inspectAuthoredDisplay(target);
                    return (
                      <li key={JSON.stringify([display.viewId, display.displayId])}>
                        {typeof target?.label === 'string' ? target.label : '未命名视图'} /{' '}
                        {inspected?.status === 'authored'
                          ? (inspected.config.layers.find((layer) => layer.id === display.layerId)?.name ?? '未命名图层')
                          : '未命名图层'}{' '}
                        · {display.branchIds.length} 条分支
                      </li>
                    );
                  })}
                </ul>
                {!!deletePrompt.relationPreview.citationIds.length && (
                  <ul aria-label="将移除的直接引文">
                    {deletePrompt.relationPreview.citationIds.map((id) => {
                      const citations = readExchange(ws?.exchangeState)?.citations;
                      const citation = Array.isArray(citations)
                        ? citations.find((item) => item && typeof item === 'object' && (item as {id?: unknown}).id === id)
                        : undefined;
                      return (
                        <li key={id}>
                          {deletionCitationSummary(citation, readExchange(ws?.exchangeState)?.sourceVersions, referenceSourceNames)}
                        </li>
                      );
                    })}
                  </ul>
                )}
                {!!deletePrompt.relationPreview.preservedSourceIds.length && (
                  <p>
                    保留来源：
                    {deletePrompt.relationPreview.preservedSourceIds.map((id) => referenceSourceNames.get(id) ?? '未命名来源').join('、')}
                  </p>
                )}
                {!!deletePrompt.relationPreview.missingSourceIds.length && (
                  <p>找不到来源：{deletePrompt.relationPreview.missingSourceIds.join('、')}</p>
                )}
              </>
            ) : deletePrompt.preview ? (
              <>
                <p>
                  将删除这条记录及其 {deletePrompt.preview.views.reduce((sum, view) => sum + view.nodes.length, 0)}{' '}
                  处显示。已有来源保留，删除后可以撤销。
                </p>
                <RecordTopicImpact views={availableViews} names={referenceRecordNames} previews={[deletePrompt.preview]} />
                <RecordRelationImpact
                  preview={deletePrompt.preview}
                  details={deletePrompt.relationDetails}
                  names={deletePrompt.names?.records}
                />
                <p>
                  受影响图层：
                  {deletePrompt.preview.views
                    .flatMap((view) =>
                      [...view.nodes, ...view.branches].map(
                        (item) =>
                          `${view.label === view.viewId ? '未命名视图' : view.label} / ${item.layerName === item.layerId ? '未命名图层' : item.layerName}`,
                      ),
                    )
                    .filter((item, index, all) => all.indexOf(item) === index)
                    .join('、') || '无'}
                </p>
                {!!deletePrompt.preview.preservedSources.length && (
                  <p>
                    保留来源：
                    {deletePrompt.preview.preservedSources
                      .map((source) => deletePrompt.names?.sources[source.id] ?? '找不到原来源')
                      .join('、')}
                  </p>
                )}
                {!!deletePrompt.preview.fieldSources.length && (
                  <p>
                    将移除资料与文献的关联：
                    {deletePrompt.preview.fieldSources
                      .map(
                        (entry) =>
                          `${panelData?.recordTypes.get(snapshot!.records.get(deletePrompt.preview!.recordId)?.typeId ?? '')?.fields.find((field) => field.id === entry.fieldId)?.label ?? entry.fieldId}（${entry.sourceIds.map((id) => referenceSourceNames.get(id) ?? `找不到来源：${id}`).join('、')}）`,
                      )
                      .join('；')}
                    ；文献保留。
                  </p>
                )}
                {!!deletePrompt.preview.missingSourceIds.length && <p>找不到来源：{deletePrompt.preview.missingSourceIds.join('、')}</p>}
                {!!deletePrompt.preview.citations.length && (
                  <>
                    <p>将移除 {deletePrompt.preview.citations.length} 条直接引文：</p>
                    <ul>
                      {deletePrompt.preview.citations.map((citation) => (
                        <li key={citation.citationId}>
                          {citation.target.kind === 'record' ? '节点' : '关系'}「
                          {citation.target.kind === 'record'
                            ? (deletePrompt.names?.records[citation.target.id] ?? '找不到原节点')
                            : (deletePrompt.names?.relations[citation.target.id] ?? '找不到原关系')}
                          」 ·{' '}
                          {deletionCitationSummary(
                            citation.citation,
                            readExchange(ws?.exchangeState)?.sourceVersions,
                            new Map(Object.entries(deletePrompt.names?.sources ?? {})),
                          )}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                {!!deletePrompt.preview.fieldReferences.length && (
                  <>
                    <p>将清空 {deletePrompt.preview.fieldReferences.length} 处可选引用：</p>
                    <ul>
                      {deletePrompt.preview.fieldReferences.map((item) => (
                        <li key={`${item.ownerKind}:${item.ownerId}:${item.fieldId}`}>
                          {item.ownerKind === 'record' ? '节点' : '关系'}「
                          {item.ownerKind === 'record'
                            ? (deletePrompt.names?.records[item.ownerId] ?? '找不到原节点')
                            : (deletePrompt.names?.relations[item.ownerId] ?? '找不到原关系')}
                          」的「{deletePrompt.names?.fields[JSON.stringify([item.ownerKind, item.ownerId, item.fieldId])] ?? '未命名字段'}
                          」
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </>
            ) : (
              !deletePrompt.error && (
                <p>删除作用于工作区里的共享{deletePrompt.operation.type === 'record.delete' ? '记录' : '关系'}。可以撤销。</p>
              )
            )}
            {deletePrompt.error && <p role="alert">{deletePrompt.error}</p>}
            {!!deletePrompt.blockingReasons?.length && (
              <ul>
                {deletePrompt.blockingReasons.map((reason, index) => (
                  <li key={index}>{reason}</li>
                ))}
              </ul>
            )}
            {(deletePrompt.detail || !!deletePrompt.preview?.citations.length || !!deletePrompt.preview?.fieldReferences.length) && (
              <details>
                <summary>技术信息</summary>
                {deletePrompt.detail && <pre>{deletePrompt.detail}</pre>}
                {deletePrompt.preview && (
                  <pre>
                    {JSON.stringify(
                      {citations: deletePrompt.preview.citations, fieldReferences: deletePrompt.preview.fieldReferences},
                      null,
                      2,
                    )}
                  </pre>
                )}
              </details>
            )}
          </div>
          <div>
            {!deletePrompt.error && !deletePrompt.pending && (
              <EditButton type="button" className="zoom-chip destructive-action" disabled={deleteBusy} onAction={() => confirmDeletion()}>
                确认删除
              </EditButton>
            )}{' '}
            <button type="button" className="zoom-chip" disabled={deleteBusy} onClick={() => setDeletePrompt(undefined)}>
              {deletePrompt.error ? '关闭' : '取消'}
            </button>
          </div>
        </section>
      )}
    </>
  );
}
