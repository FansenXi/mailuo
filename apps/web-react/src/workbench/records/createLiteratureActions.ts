import {workspaceRecord} from '../../workspace';
import {ProjectEditOutcomeError} from '../../project-service';
import type {Session} from '../project/useSessionState';
import type {Live} from '../drafts/useLiveState';
import type {Selection} from '../canvas/useSelectionState';
import type {History} from '../project/useHistory';
import type {Fields} from '../drafts/useFields';
import type {Drafts} from '../drafts/useDraftsState';

type Inputs = {
  session: Session; live: Live; selection: Selection; history: History; fields: Fields; drafts: Drafts;
};

export function createLiteratureActions({
  session: {draftSession, latestWorkspace, currentSession, projectWriteContext},
  live: {liveQueue, trackPublication},
  selection: {selectedRecordRef},
  history: {projectService, submitEdit, recovery},
  fields: {liveRecordGroup},
  drafts: {changeLiteratureDraft},
}: Inputs){
  async function editFieldLiterature(recordId:string,fieldId:string,action:{kind:'add'|'remove';sourceId:string}|{kind:'create';title:string}){
    const session=draftSession;
    let createdSourceId:string|undefined;
    const pending=liveQueue.current.then(async()=>{
    const current=latestWorkspace.current;
    if(!current||session!==currentSession()||selectedRecordRef.current!==recordId)throw Error('项目或选中对象已变化，请重新操作');
    if(projectWriteContext.current.readOnly)throw Error('当前项目不可编辑');
    const record=workspaceRecord(current,recordId);
    if(!record)throw Error('资料已变化，请重新操作');
    const plan=await projectService.previewSourceAuthoring({kind:'field-literature',value:{recordId,fieldId,action}});
    if(action.kind==='create')createdSourceId=plan.summary.sourceId;
    liveRecordGroup.current=undefined;
    await submitEdit(current,{
      commit:()=>projectService.commitSourceAuthoring(plan),
      origin:{kind:'record',id:recordId,typeId:record.typeId,fieldIds:[fieldId]}
    });
    if(action.kind==='create')changeLiteratureDraft(JSON.stringify([session,recordId,fieldId]),'');
    });
    trackPublication(pending);
    try{await pending;}catch(error){if(error instanceof ProjectEditOutcomeError&&error.originating&&action.kind==='create'&&createdSourceId&&(!recovery.current.literature||recovery.current.literature.session!==session)&&session===currentSession())recovery.current.literature={session,recordId,fieldId,sourceId:createdSourceId,title:action.title.trim()};throw error;}
  }

  return {editFieldLiterature};
}

export type LiteratureActions = ReturnType<typeof createLiteratureActions>;
