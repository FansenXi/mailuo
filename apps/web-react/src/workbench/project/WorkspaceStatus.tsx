import {AgentReview} from '../../AgentReview';
import type {LiveStyleOperation} from '../../../../../packages/workspace-commands/src/live-style-intent.js';
import type {LiveContextPin} from '../../live-context-pin';
import {getName, referenceText} from '../../record-labels';
import {CanvasRenameDialog} from '../../CanvasRenameDialog';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {WorkspaceActions} from '../useWorkspaceActions';

type Inputs =
  Pick<WorkbenchState, 'selection' | 'session' | 'live' | 'drafts' | 'feedback' | 'catalog'> &
  Pick<WorkspaceModel, 'history' | 'projectMenu'> &
  Pick<WorkspaceActions,
    'canvasCommands' | 'topicCommands' | 'recoveryActions' | 'sessionSync' | 'availability' | 'navigation'
  >;

export function WorkspaceStatus({
  selection: {canvasRename, setCanvasRename},
  session: {draftSession, serviceUnavailable, ws, projectReadOnly, externalRevision, latestWorkspace},
  live: {livePending, pendingBannerItems, liveInputs, trackResume},
  drafts: {editorDraftDirty},
  feedback: {setNotice},
  catalog: {snapshot, panelData},
  history: {historyOutcome, projectService, historyPending, submitEdit, historyError, setHistoryRetry},
  projectMenu: {projectName},
  canvasCommands: {commitCanvasRename, topicDialogOpen},
  topicCommands: {focusTopicCanvas},
  recoveryActions: {recoverHistoryOutcome, showPendingEntity, discardPendingEntity},
  sessionSync: {reviewId, setReviewId},
  availability: {canRefreshSession},
  navigation: {returnToWorkspaceStart},
}: Inputs) {
  return (
    <>
      {canvasRename && (
        <CanvasRenameDialog
          renderId={canvasRename.selection[0]?.renderId}
          occurrences={canvasRename.occurrences}
          initial={canvasRename.initial}
          onCommit={commitCanvasRename}
          onCancel={() => setCanvasRename(undefined)}
          onCommitted={focusTopicCanvas}
          pendingOutcome={historyOutcome?.session === draftSession}
          onRecover={async () => {
            const result = await recoverHistoryOutcome((message) => {
              throw Error(message);
            });
            return result?.outcome;
          }}
        />
      )}
      {historyOutcome?.session === draftSession && !topicDialogOpen && !historyOutcome.writerId && (
        <div role="alert">
          {historyOutcome.message}{' '}
          <button type="button" disabled={livePending} onClick={() => void recoverHistoryOutcome()}>
            重新读取项目
          </button>
        </div>
      )}
      {serviceUnavailable && <div role="status">项目服务暂时不可用，当前输入仍然保留。</div>}
      {reviewId && ws && !historyOutcome && (
        <AgentReview
          key={reviewId}
          id={reviewId}
          service={projectService}
          blocked={
            !canRefreshSession ||
            projectReadOnly ||
            externalRevision ||
            !!livePending ||
            historyPending ||
            editorDraftDirty ||
            projectName.editing
          }
          finish={(message) => {
            setReviewId(undefined);
            setNotice(message);
          }}
          accept={(review) =>
            submitEdit(ws, {
              commit: () => projectService.commitReview(review),
              canCommit: () => latestWorkspace.current === ws && projectService.historyState()?.revision === review.expectedRevision,
            })
          }
        />
      )}
      {externalRevision && !historyOutcome && (
        <div role="status">当前会话有新修改。{canRefreshSession ? '正在读取会话更新。' : '请先处理当前输入，再读取会话更新。'}</div>
      )}
      {pendingBannerItems.length > 0 && (
        <section role="status" aria-label="待处理输入">
          <p>有尚未生效的输入，请返回原位置后按回车或继续修改以应用。</p>
          {pendingBannerItems.map((item, index) => {
            const id = typeof item.target.path[0] === 'string' ? item.target.path[0] : '',
              field = typeof item.target.path[1] === 'string' ? item.target.path[1] : '';
            const record = snapshot?.records.get(id),
              relation = snapshot?.relations.get(id),
              source = snapshot?.sources.get(id);
            const view = ws?.viewEditors.find((value) => value.view.id === id)?.view,
              viewLabel = typeof view?.label === 'string' && view.label ? view.label : '未命名视图';
            const label =
              item.target.kind === 'record'
                ? getName(record, ws?.presentation)
                : item.target.kind === 'relation'
                  ? (relation && panelData?.relationTypes.get(relation.typeId)?.label) || '未命名关系'
                  : item.target.kind === 'source'
                    ? referenceText(source?.title) || '未命名来源'
                    : item.target.kind === 'context'
                      ? (ws?.contexts?.find((value) => value.context.id === id)?.context.label ?? '未命名专题')
                      : viewLabel;
            const fieldLabel =
              item.target.kind === 'record'
                ? panelData?.recordTypes.get(record?.typeId ?? '')?.fields.find((value) => value.id === field)?.label
                : item.target.kind === 'relation'
                  ? panelData?.relationTypes.get(relation?.typeId ?? '')?.fields?.find((value) => value.id === field)?.label
                  : item.target.kind === 'source'
                    ? field === 'title'
                      ? '标题'
                      : '定位'
                    : item.target.kind === 'position'
                      ? `${getName(snapshot?.records.get(field), ws?.presentation) || '未命名对象'} · ${item.target.path.at(-1) === 'x' ? '横坐标' : '纵坐标'}`
                      : item.target.kind === 'layer'
                        ? '图层名称'
                        : item.target.kind === 'context'
                          ? '专题输入'
                          : item.target.kind === 'context-pin'
                            ? `专题固定位置 · ${item.target.path.at(-1) === 'x' ? '横坐标' : '纵坐标'}`
                            : item.target.kind === 'style'
                              ? '样式输入'
                              : item.target.kind === 'batch-position'
                                ? '批量位移'
                                : '批量字段';
            let content = String(item.value ?? '');
            if (item.target.kind === 'position')
              try {
                const raw = JSON.parse(content) as {x: string; y: string},
                  axis = item.target.path.at(-1);
                if (axis === 'x' || axis === 'y') content = raw[axis];
              } catch {
                /* Retain the original input for inspection. */
              }
            if (item.target.kind === 'context-pin')
              try {
                const {pin} = JSON.parse(content) as {pin: LiveContextPin};
                content = pin.axis === 'x' ? pin.rawX : pin.rawY;
              } catch {
                /* Preserve raw input. */
              }
            if (item.target.kind === 'style')
              try {
                const value = JSON.parse(content) as {raw?: string; operation: LiveStyleOperation};
                content =
                  value.raw ??
                  (value.operation.type === 'view.style.clear'
                    ? '清除本范围样式'
                    : value.operation.type === 'view.style.set'
                      ? JSON.stringify(value.operation.value)
                      : '样式规则');
              } catch {
                /* Preserve raw input. */
              }
            return (
              <div key={item.sequence}>
                <p>
                  第 {index + 1} 项：{label || '未命名对象'} · {fieldLabel || '未命名字段'}{' '}
                  <button type="button" disabled={livePending} onClick={() => showPendingEntity(item)}>
                    查看输入
                  </button>{' '}
                  {liveInputs.canRetryScheduled(item) && (
                    <button
                      type="button"
                      disabled={livePending || historyOutcome?.session === draftSession}
                      onClick={() => {
                        if (liveInputs.retryScheduled(item)) {
                          trackResume();
                        }
                      }}
                    >
                      重试此输入
                    </button>
                  )}{' '}
                  {item.target.kind !== 'context' && (
                    <button
                      type="button"
                      disabled={livePending || liveInputs.uncertain(draftSession)?.sequence === item.sequence}
                      onClick={() => discardPendingEntity(item)}
                    >
                      放弃此输入
                    </button>
                  )}
                </p>
                <details>
                  <summary>查看保留内容</summary>
                  <pre>{content}</pre>
                </details>
              </div>
            );
          })}
        </section>
      )}
      {historyPending && (
        <div role={historyError ? 'alert' : 'status'}>
          {historyError || '正在准备工作区操作历史…'}
          {historyError && (
            <>
              <button onClick={() => setHistoryRetry((value) => value + 1)}>重试</button>
              <button onClick={() => void returnToWorkspaceStart()}>返回工作区首页</button>
            </>
          )}
        </div>
      )}
    </>
  );
}
