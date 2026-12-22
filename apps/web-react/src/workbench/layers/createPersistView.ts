import {type WorkspaceViewEdit} from '../../workspace';
import type {Session} from '../project/useSessionState';
import type {History} from '../project/useHistory';
import type {Transitions} from '../navigation/useTransitionsState';
import type {DraftActions} from '../drafts/createDraftActions';
import type {Feedback} from '../project/useFeedbackState';

type Inputs = {
  session: Session; history: History; transitions: Transitions; draftActions: DraftActions; feedback: Feedback;
};

export function createPersistView({
  session: {ws},
  history: {submitEdit},
  transitions: {mode},
  draftActions: {clearEditorDraft},
  feedback: {setNotice},
}: Inputs){
  async function persistViewChange(edit:WorkspaceViewEdit){
    if(!ws)return;
    await submitEdit(ws,{
      action:edit==='undo'||edit==='redo'?{kind:edit}:
      {kind:'edit',operations:[{type:'view.edit',viewId:ws.view.id,operations:[edit]}]}
    });
    if(mode==='position')clearEditorDraft();
    if(edit!=='undo'&&edit!=='redo')setNotice('已保存布局','confirmation');
  }

  return {persistViewChange};
}

export type PersistView = ReturnType<typeof createPersistView>;
