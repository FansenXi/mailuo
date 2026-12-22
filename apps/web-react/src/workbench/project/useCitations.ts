import {useState} from 'react';
import type {CitationActions} from '../../CitationComposer';
import {type CitationEdit} from '../../citation-workspace';
import type {Session} from './useSessionState';
import type {Live} from '../drafts/useLiveState';
import type {History} from './useHistory';
import type {DraftActions} from '../drafts/createDraftActions';
import type {Feedback} from './useFeedbackState';
import type {Layers} from '../layers/useLayersState';
import type {Files} from './useFilesState';

type Inputs = {
  session: Session; live: Live; history: History; draftActions: DraftActions; feedback: Feedback;
  layers: Layers; files: Files;
};

export function useCitations({
  session: {draftSession, latestWorkspace, currentSession, projectReadOnly},
  live: {liveQueue},
  history: {writingWorkspace, submitEdit, historyPending},
  draftActions: {clearEditorDraft},
  feedback: {setNotice},
  layers: {layerWorkspaceMode},
  files: {projectPreparing},
}: Inputs){
  const [savingCitation,setSavingCitation]=useState(false);
  async function commitCitation(edit:CitationEdit){
    const session=draftSession;await liveQueue.current;const current=latestWorkspace.current;
    if(!current||session!==currentSession()||projectReadOnly||writingWorkspace.current)throw Error('当前工作区暂时不能保存引文，请稍后重试。');
    setSavingCitation(true);
    try{
      const sameSession=()=>session===currentSession();
      await submitEdit(current,{action:{kind:'edit',operations:[edit]},canCommit:()=>sameSession()&&current===latestWorkspace.current});
      if(!sameSession())return;
      if(edit.type==='source.version.upsert')clearEditorDraft();
      setNotice(edit.type==='source.version.upsert'?'已保存正文版本':'已保存引文');
    }finally{setSavingCitation(false);}
  }
  const citationActions:CitationActions|undefined=projectReadOnly||layerWorkspaceMode==='preview'?undefined:{
    saving:savingCitation||projectPreparing||historyPending,
    onReverify:(id,expectedLocator,locator)=>commitCitation({type:'citation.reverify',id,expectedLocator,
      expectedVersionId:expectedLocator.versionId,locator}),
    onSetCitation:value=>commitCitation({type:'citation.set',value}),
  };

  return {savingCitation, commitCitation, citationActions};
}

export type Citations = ReturnType<typeof useCitations>;
