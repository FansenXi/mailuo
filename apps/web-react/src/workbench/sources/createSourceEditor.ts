import type {KeyboardEvent as ReactKeyboardEvent} from 'react';
import {workspaceSource} from '../../workspace';
import {isSubmitEnter} from '../../keyboard-submit';
import {editFailureMessage} from '../project/failures';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {DraftActions} from '../drafts/createDraftActions';
import type {Fields} from '../drafts/useFields';

type Inputs =
  Pick<WorkbenchState, 'sources' | 'drafts' | 'session' | 'feedback' | 'live' | 'transitions' | 'dock'> &
  Pick<WorkspaceModel, 'history'> &
  {draftActions: DraftActions; fields: Fields};

export function createSourceEditor({
  sources: {
    editingSourceRef, sourceFileRead, setSourceFile, setSourceText, setEditingSource, setSourceTitle,
    setSourceUri, editingSource, sourceText, sourceTitle, sourceFile, sourceImport, sourceUri, setRecentSource,
    createSourceButton
  },
  drafts: {editorDraftDirtyRef, draftClock, requestDraftAction, markEditorDraft},
  session: {draftSession, currentSession, latestWorkspace, projectReadOnly},
  feedback: {setNotice},
  live: {livePending, liveQueue, invalidSourceValues, liveInputs},
  transitions: {modeRef},
  dock: {composingInput},
  history: {submitEdit, projectService},
  draftActions: {clearEditorDraft},
  fields: {liveSourceGroup, queueSourceField},
}: Inputs) {
  function loadSource(id: string, afterLive = false, discardDraft = false) {
    if (!discardDraft && !editingSourceRef.current && editorDraftDirtyRef.current) {
      const session = draftSession,
        revision = draftClock.current;
      requestDraftAction({kind: 'other', session}, true, 'target', () => {
        if (session === currentSession() && revision === draftClock.current) loadSource(id, afterLive, true);
        else setNotice('项目或输入已变化，请重新操作。');
      });
      return;
    }
    if (!afterLive && livePending) {
      const session = draftSession;
      void liveQueue.current.then(() => {
        if (session === currentSession()) loadSource(id, true, discardDraft);
      });
      return;
    }
    sourceFileRead.current++;
    setSourceFile(undefined);
    if (discardDraft) clearEditorDraft();
    setSourceText('');
    const source = workspaceSource(latestWorkspace.current, id);
    const locator =
      typeof source?.url === 'string'
        ? 'url'
        : typeof source?.uri === 'string'
          ? 'uri'
          : typeof source?.archive_id === 'string'
            ? 'archive_id'
            : 'uri';
    setEditingSource(source ? {id: source.id, locator} : undefined);
    liveSourceGroup.current = undefined;
    setSourceTitle(
      invalidSourceValues.get(JSON.stringify([draftSession, id, 'title'])) ?? (typeof source?.title === 'string' ? source.title : ''),
    );
    setSourceUri(
      invalidSourceValues.get(JSON.stringify([draftSession, id, locator])) ??
        (typeof source?.[locator] === 'string' ? source[locator] : ''),
    );
  }
  async function selectSourceText(file: File) {
    if (projectReadOnly || editingSource) return;
    if (sourceText) {
      setNotice('请先清空正文，再选择文件。');
      return;
    }
    const sequence = ++sourceFileRead.current,
      session = draftSession,
      revision = draftClock.current;
    setSourceFile({name: file.name, loading: true});
    const ownsRead = () =>
      sequence === sourceFileRead.current &&
      revision === draftClock.current &&
      modeRef.current === 'source' &&
      !editingSourceRef.current &&
      session === currentSession();
    try {
      if (!/\.(txt|md)$/i.test(file.name)) throw Error('请选择 .txt 或 .md 文件。');
      const text = new TextDecoder('utf-8', {fatal: true}).decode(await file.arrayBuffer());
      if (!ownsRead()) return;
      if (text.includes('\0')) throw Error('文件包含无法作为正文读取的字符。');
      if (!text.trim()) throw Error('文件正文为空。');
      setSourceFile({name: file.name, loading: false});
      setSourceText(text);
      if (!sourceTitle.trim()) setSourceTitle(file.name.replace(/\.(txt|md)$/i, '') || file.name);
      markEditorDraft();
    } catch (error) {
      if (ownsRead())
        setNotice(error instanceof TypeError ? '文件不是有效的 UTF-8 文本。' : error instanceof Error ? error.message : String(error));
    } finally {
      if (sequence === sourceFileRead.current) setSourceFile((state) => (state?.loading ? undefined : state));
    }
  }
  const saveSource = async () => {
    const current = latestWorkspace.current,
      session = draftSession;
    if (!current || projectReadOnly || editingSource) return;
    const revision = draftClock.current;
    const ownsDraft = () =>
      modeRef.current === 'source' && !editingSourceRef.current && draftClock.current === revision && session === currentSession();
    try {
      if (sourceFile?.loading) throw Error('正在读取正文，请稍后再保存。');
      if (sourceImport.current?.value.trim()) throw Error('请先导入或清空来源 JSONL。');
      if (!sourceTitle.trim()) throw Error('请填写来源标题。');
      if (sourceText && !sourceText.trim()) throw Error('正文为空，请填写正文或清空正文后创建来源。');
      if (sourceText.includes('\0')) throw Error('正文包含无法保存的字符。');
      const stillCurrent = () => ownsDraft() && current === latestWorkspace.current;
      if (sourceText) {
        const id = `source:${crypto.randomUUID()}`;
        if (workspaceSource(current, id)) throw Error('来源身份冲突，请重试。');
        await submitEdit(current, {
          action: {
            kind: 'edit',
            operations: [
              {type: 'source.upsert', value: {id, title: sourceTitle.trim(), uri: sourceUri.trim(), reviewStatus: 'unverified'}},
              {
                type: 'source.version.upsert',
                value: {
                  sourceId: id,
                  versionId: `version:${crypto.randomUUID()}`,
                  label: '初版',
                  pages: [{pageId: `page:${crypto.randomUUID()}`, label: '正文', text: sourceText}],
                },
              },
            ],
          },
          canCommit: stillCurrent,
          origin: {kind: 'source', id, typeId: '', fieldIds: ['title', 'uri'], wasNew: true},
        });
        if (ownsDraft()) {
          loadSource('', false, true);
          setRecentSource({session, id});
          setNotice('已创建来源和正文');
        }
      } else {
        const plan = await projectService.prepareSourceCreation(sourceTitle, sourceUri);
        if (!stillCurrent()) throw Error('项目或输入已变化，请重新操作');
        await submitEdit(current, {
          commit: plan.commit,
          canCommit: stillCurrent,
          origin: {kind: 'source', id: plan.id, typeId: '', fieldIds: ['title', 'uri'], wasNew: true},
        });
        if (ownsDraft()) {
          loadSource('', false, true);
          setNotice('已更新工作区');
        }
      }
    } catch (error) {
      setNotice(editFailureMessage(error, `操作未执行：${String(error)}`));
    }
  };
  function createSourceOnEnter(event: ReactKeyboardEvent<HTMLInputElement>, field: 'title' | 'url' | 'uri' | 'archive_id') {
    if (projectReadOnly || !isSubmitEnter(event, composingInput.current)) return;
    if (editingSource) {
      const input = invalidSourceValues.receipt(JSON.stringify([draftSession, editingSource.id, field]));
      if (!input) return;
      event.preventDefault();
      event.stopPropagation();
      if (liveInputs.canRetryScheduled(input)) queueSourceField(field, event.currentTarget.value, input);
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    createSourceButton.current?.click();
  }

  return {loadSource, selectSourceText, saveSource, createSourceOnEnter};
}

export type SourceEditor = ReturnType<typeof createSourceEditor>;
