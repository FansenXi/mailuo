import {useState} from 'react';
import type {CitationActions} from '../../CitationComposer';
import type {CitationEdit} from '../../citation-workspace';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {DraftActions} from '../drafts/createDraftActions';

type Inputs =
  Pick<WorkbenchState, 'session' | 'live' | 'feedback' | 'layers' | 'files'> &
  Pick<WorkspaceModel, 'history'> &
  {draftActions: DraftActions};

export function useCitations({
  session: {draftSession, latestWorkspace, currentSession, projectReadOnly},
  live: {liveQueue},
  feedback: {setNotice},
  layers: {layerWorkspaceMode},
  files: {projectPreparing},
  history: {writingWorkspace, submitEdit, historyPending},
  draftActions: {clearEditorDraft},
}: Inputs) {
  const [savingCitation, setSavingCitation] = useState(false);
  async function commitCitation(edit: CitationEdit) {
    const session = draftSession;
    await liveQueue.current;
    const current = latestWorkspace.current;
    if (!current || session !== currentSession() || projectReadOnly || writingWorkspace.current)
      throw Error('当前工作区暂时不能保存引文，请稍后重试。');
    setSavingCitation(true);
    try {
      const sameSession = () => session === currentSession();
      await submitEdit(current, {
        action: {kind: 'edit', operations: [edit]},
        canCommit: () => sameSession() && current === latestWorkspace.current,
      });
      if (!sameSession()) return;
      if (edit.type === 'source.version.upsert') clearEditorDraft();
      setNotice(edit.type === 'source.version.upsert' ? '已保存正文版本' : '已保存引文');
    } finally {
      setSavingCitation(false);
    }
  }
  const citationActions: CitationActions | undefined =
    projectReadOnly || layerWorkspaceMode === 'preview'
      ? undefined
      : {
          saving: savingCitation || projectPreparing || historyPending,
          onReverify: (id, expectedLocator, locator) =>
            commitCitation({type: 'citation.reverify', id, expectedLocator, expectedVersionId: expectedLocator.versionId, locator}),
          onSetCitation: (value) => commitCitation({type: 'citation.set', value}),
        };

  return {savingCitation, commitCitation, citationActions};
}
