import {createEditActivity,type EditPending} from './edit-activity.js';
import type {AuthoredArrangement} from '../../../packages/spatial-engine/src/authored-arrangement.js';
import {rememberEdit} from './recent-session.js';
import {WorkspaceDigestChannel} from './workspace-digest-channel';
import {CommitWorkspaceText,confirmsEditGroup,snapshotSha256} from './commit-workspace';
import {
  browserProjectFileTarget, openProjectBackupDatabase, readProjectBackup, ProjectSourceChangedError,
  ProjectWriteError,
} from '../../../packages/project-files/src/index.js';
import type {HistoryAction} from '../../../packages/workspace-commands/src/index.js';
import {isDirectLayerEdit} from '../../../packages/workspace-commands/src/layer-intent.js';
import {relationCandidatesFor} from '../../../packages/workspace-commands/src/relation-candidates.js';
import {sameValue} from '../../../packages/workspace-commands/src/value-equality.js';
import {trackFileChanges,trackProjectCopy,type ProjectCopyState,type FileWriteIssue} from './project-copy-state.js';
import type {ProjectPickerHandle} from './project-file-adapter.js';
import {
  createProjectWorkspaceReader, planWorkspaceLink, planWorkspaceNode, expectedRecordCreation, selectWorkspaceView,
  type Workspace, type RecordCreationIntent,
} from './workspace.js';
import {
  ProjectClient, ProjectResultUnknown, ProjectHistoryNotCommitted, ProjectPlanResultUnknown, ProjectPlanExpired,
  submittedPlan, usesDirectCommit, type RemoteProjectSnapshot, type RemoteHistoryRequest, type RemoteCommitResult,
} from './project-client.js';
import type {
  CutClipboardSelection, CutPastePreview, CutPasteTarget,
} from '../../../packages/workspace-commands/src/cut-clipboard.js';
import type {LiveStyleIntent} from '../../../packages/workspace-commands/src/live-style-intent.js';
import type {CitationPreservingCopyRequest} from '../../../packages/workspace-commands/src/copy-citation-transaction.js';
import type {GraphProjection,RelationEntity} from '../../../packages/core-model/src/index.js';
import type {RecordFusionOperation} from '../../../packages/workspace-commands/src/record-fusion.js';
import type {ContextIntent} from '../../../packages/workspace-commands/src/context-intent-plan.js';
import type {CanvasNodeCreationInput} from '../../../packages/workspace-commands/src/canvas-node-create.js';
import type {CanvasLinkIntent} from '../../../packages/workspace-commands/src/canvas-link.js';
import type {previewNodeDisplayMove,NodeDisplayMoveOp} from '../../../packages/view-engine/src/index.js';
import type {SchemaStyleImpact} from '../../../packages/workspace-commands/src/schema-style-impact.js';
import type {
  ProjectCopyPreview, DeletionTicket, ProjectDisplayDeletionPreview, ProjectRecordsDeletionPreview,
  ProjectRecordDeletionPreview, ProjectRelationDeletionPreview, ProjectParticipantPreview, CanvasNodePlan,
  ProjectCanvasNodePreview, ProjectInitialLayer, ProjectLayerActionPreview, ReviewedLayerPlan, RecordCreationPlan,
  ProjectRecordCreationPreview, RecordCreationExpected, ProjectRelationCreationIntent,
  ProjectRelationCreationPreview, ProjectPositionOffsetIntent, ProjectPositionOffsetPreview,
  ProjectDisplayMovePreview, ProjectLayerRemovalSummary, ProjectSchemaMigrationPreview,
  ProjectInstanceImportPreview, FieldIntent, ProjectFieldIntentPreview, SourceAuthoringIntent,
  SourceCreationRequest, ProjectSourceAuthoringPreview, ProjectLiveStylePreview, ProjectCheckpointInfo,
  ProjectCheckpointPreview, ProjectContextPreview, ProjectCanvasLinkPreview, RelationReferenceIntent,
  ProjectRelationReferencePreview, ProjectFusionPreview, ProjectChoice, LayerEditorAction,
} from './project-edit-contracts';
import {
  recoveryVerifier, verifyDirectLayerEdit, verifyDirectPositionOffset, verifyDirectSourceCreation,
  verifyDirectRecordCreation, verifyDirectCanvasNode, verifyDirectCanvasLink,
} from './project-edit-verification';
import {matchesPositionSnapshot, directPositionTargets, matchesSnapshot} from './project-edit-baseline';
import {DirectPlans, reviewedIntent} from './project-edit-plans';

export type {
  ProjectCopyPreview, ProjectDisplayDeletionPreview, ProjectRecordsDeletionPreview, ProjectRecordDeletionPreview,
  ProjectRelationDeletionPreview, ProjectParticipantPreview, ProjectCanvasNodePreview, ProjectInitialLayer,
  ProjectLayerActionPreview, ProjectRecordCreationPreview, ProjectRelationCreationIntent,
  ProjectRelationCreationPreview, ProjectPositionOffsetIntent, ProjectPositionOffsetPreview,
  ProjectDisplayMovePreview, ProjectLayerRemovalSummary, SchemaAuthoringIntent, ProjectSchemaMigrationPreview,
  ProjectInstanceImportPreview, FieldIntent, ProjectFieldIntentPreview, SourceAuthoringIntent,
  ProjectSourceAuthoringPreview, ProjectLiveStylePreview, ProjectCheckpointInfo, ProjectCheckpointPreview,
  ProjectContextPreview, ProjectCanvasLinkPreview, ProjectFusionPreview, ProjectChoice,
} from './project-edit-contracts';

export interface ProjectServiceHost {
  prepareCatalog?:(next:Workspace,previous:Workspace,started:number)=>Promise<void>;
  yieldPublication?:()=>Promise<void>;
  pendingInputFrame?:()=>Promise<void>|undefined;
  workspace:Workspace|null; revision:number; draftRevision:number; cacheKey:string; sessionId?:string;
  pendingDraft:boolean; readOnly:boolean;
  selectionKey?:()=>string;
  editArrangement?:(workspace:Workspace,unplacedLayer?:string)=>AuthoredArrangement|undefined;
  adoptRemote:(client:ProjectClient,snapshot:RemoteProjectSnapshot,name:string,expected:ProjectChoice)=>Promise<void>;
  outcome:(outcome:'committed'|'unknown')=>void;
}
type SourceBinding={handle:ProjectPickerHandle;sha256:string;issue?:FileWriteIssue;backup?:string;written?:boolean};
export interface ProjectFileState {
  name:string;fileName?:string;sessionId:string;canSave:boolean;readOnly:boolean;originalSha256:string;
  issue?:FileWriteIssue;written:boolean;detached?:boolean;visibilityOnly?:true;
}
export interface ChangeReview {
  previewId:string;expectedRevision:number;requestId:string;title:string;
  changes:Array<{kind:string;id:string;label:string;lines:string[];before:Record<string,unknown>|null;after:Record<string,unknown>|null}>;
}
export interface ProjectHistoryState {key:string;workspaceId:string;revision:number;canUndo:boolean;canRedo:boolean;}
export interface ProjectServiceView {hasWorkspace:boolean;revision:number;pendingDraft:boolean;}
export class ProjectEditOutcomeError extends Error {
  constructor(readonly outcome:'committed'|'unknown',readonly originating=false){
    super(outcome==='committed'?'操作已提交，但界面尚未同步。请先重新读取项目并检查操作历史，暂勿重复操作。':'操作结果尚未确认。请先重新读取项目并检查操作历史，暂勿重复操作。');
    this.name='ProjectEditOutcomeError';
  }
}
export function projectEditFailureMessage(error:unknown,fallback:string):string{return error instanceof ProjectEditOutcomeError?error.message:fallback;}

type Submission=
  | {kind:'action';action:HistoryAction;canCommit?:()=>boolean}
  | {kind:'plan';path:string;input:unknown;revision:number;verify?:(workspace:Workspace)=>void};
type PendingSubmission=
  | {kind:'action';path:'commit';request:RemoteHistoryRequest}
  | {kind:'plan';path:string;request:unknown};

/** One owner of the live history session and the project file binding. UI supplies intents, never file snapshots. */
export class ProjectService {
   #remote?:{client:ProjectClient;reader:ReturnType<typeof createProjectWorkspaceReader>;snapshot:RemoteProjectSnapshot;directFields:boolean;directNodes:boolean;directRecords:boolean;directSources:boolean;directLayers:boolean;directLinks:boolean;directOffsets:boolean;directOffsetFreeze:boolean;name:string;openedFromFile:boolean;sourceName?:string;copyName?:string;fileName?:string;sourceChanges?:ReturnType<typeof trackFileChanges>;copy?:ReturnType<typeof trackProjectCopy>;file?:SourceBinding;pending?:PendingSubmission;cut?:{selection:CutClipboardSelection;preview?:object};invalidation?:Promise<void>;invalidationError?:unknown};
  readonly #digests=new WorkspaceDigestChannel();
  readonly #directLayerPlans=new DirectPlans<ProjectLayerActionPreview>();
  readonly #directRecordPlans=new DirectPlans<ProjectRecordCreationPreview,{expected:RecordCreationExpected}>();
  readonly #directCanvasPlans=new DirectPlans<ProjectCanvasNodePreview>();
  readonly #directLinkPlans=new DirectPlans<Extract<ProjectCanvasLinkPreview,{requiresDetails:false}>,{ownsInput:()=>boolean}>();
  readonly #directOffsetPlans=new DirectPlans<ProjectPositionOffsetPreview>();
   #fileGeneration=0;
   #mutation=0;
  // File choices become invalid as soon as a write starts. Expose the
  // same lock to file controls without giving them ownership of the write.
  readonly #writes=createEditActivity();
  readonly writes:EditPending={pending:this.#writes.pending,subscribe:this.#writes.subscribe};
  #beginWrite(){
    const release=this.#writes.acquire();
    if(!release)throw Error('请等待当前工作区操作完成');
    return release;
  }
   #cutUncertain=false;
  #host:()=>ProjectServiceHost;
  constructor(host:()=>ProjectServiceHost){this.#host=host;}
  requireResolvedEdit(){
    if(this.#remote?.pending)throw new ProjectEditOutcomeError('unknown');
  }
  view():ProjectServiceView {const h=this.#host();return {hasWorkspace:!!h.workspace,revision:h.revision,pendingDraft:h.pendingDraft};}
  requestedCopy():ProjectCopyState|undefined {
    const remote=this.#remote;
    if(!remote?.copy||!this.isActive())return;
    return remote.copy(remote.snapshot.workspace,this.#host().pendingDraft||this.hasUnconfirmedEdit(),remote.copyName!==remote.name);
  }
  fileState():ProjectFileState|undefined {
    const remote=this.#remote;
    if(!remote)return;
    const {name,fileName,file,snapshot,client}=remote;
    const visibilityOnly=remote.sourceName===name&&!file?.issue&&!this.hasUnconfirmedEdit()&&
      !this.#host().pendingDraft&&remote.sourceChanges?.(snapshot.workspace)==='visibility';
    return {name,fileName,sessionId:client.sessionId,...(visibilityOnly?{visibilityOnly:true}:{}),
      ...(remote.openedFromFile&&!remote.sourceChanges&&!file?{detached:true}:{}),canSave:!!file&&!file.issue&&!snapshot.readOnly,
      readOnly:snapshot.readOnly,originalSha256:file?.sha256??'',issue:file?.issue,written:!!file?.written};
  }
  async renameProject(name:string):Promise<void>{
    const remote=this.#remote;
    if(!remote||!this.isActive())throw Error('项目会话已切换');
    if(this.#writes.pending()||remote.pending)throw Error('请先处理尚未确认的修改');
    this.#mutation++;
    const previousName=remote.name;
    const result=await remote.client.post<{name:string}>('rename-project',{name,expectedName:previousName});
    if(this.#remote!==remote)throw Error('项目会话已切换');
    remote.name=result.name;remote.snapshot={...remote.snapshot,name:result.name};
    if(result.name!==previousName)rememberEdit(remote.snapshot.projectId,remote.client.sessionId,remote.snapshot.revision);
  }
  hasUnconfirmedEdit():boolean {return this.#writes.pending()||!!this.#remote?.pending;}
  hasBackup():boolean{return !!this.#remote?.file?.backup;}
  isActive():boolean {return !!this.#remote&&this.#host().sessionId===this.#remote.client.sessionId;}
  isDirty():boolean {
    const host=this.#host(),remote=this.#remote;
    return !!host.workspace&&(!remote||host.pendingDraft||!!remote.pending||
      !!remote.file?.issue||remote.sourceName!==remote.name||remote.sourceChanges?.(remote.snapshot.workspace)!=='same');
  }
  isReady():boolean{return !!this.#remote;}
  choice():ProjectChoice {const h=this.#host();return Object.freeze({generation:this.#fileGeneration,mutation:this.#mutation,revision:h.revision,draftRevision:h.draftRevision,
    cacheKey:h.cacheKey,sessionId:h.sessionId,workspaceId:h.workspace?.id});}
  #workspaceCurrent(choice:ProjectChoice,h:ProjectServiceHost):boolean {
    return !this.#writes.pending()&&this.#fileGeneration===choice.generation&&this.#mutation===choice.mutation&&h.revision===choice.revision&&
      h.cacheKey===choice.cacheKey&&h.sessionId===choice.sessionId&&h.workspace?.id===choice.workspaceId;
  }
  choiceCurrent(choice:ProjectChoice,requireNoDraft=false):boolean {
    const h=this.#host();
    return this.#workspaceCurrent(choice,h)&&h.draftRevision===choice.draftRevision&&(!requireNoDraft||!h.pendingDraft);
  }
  // Draft revisions also advance on the next keystroke. Only an active
  // queued input may finish its own preview through that change. Standalone
  // previews still require exactly the draft that started the operation.
  #previewCurrent(choice:ProjectChoice,revision:number,ownsInput?:()=>boolean):boolean {
    if(!ownsInput)return this.choiceCurrent(choice);
    const remote=this.#remote,host=this.#host();
    return !!remote&&remote.snapshot.revision===revision&&!host.readOnly&&!remote.pending&&
      this.#workspaceCurrent(choice,host)&&ownsInput();
  }
  #check(choice:ProjectChoice,requireNoDraft=false):ProjectServiceHost {
    if(!this.choiceCurrent(choice,requireNoDraft))throw Error('工作区在准备文件时发生变化，请重试');
    return this.#host();
  }
  historyState():ProjectHistoryState|undefined {const remote=this.#remote;if(!remote)return;const s=remote.snapshot;return {key:`remote:${remote.client.sessionId}`,workspaceId:s.projectId,revision:s.revision,canUndo:s.canUndo,canRedo:s.canRedo};}
  async revisionStatus(){
    const remote=this.#remote;if(!remote)throw Error('项目服务尚未连接');
    const {revision,reviewId}=await remote.client.status();
    if(this.#remote!==remote)throw Error('项目会话已变化');
    return {changed:revision!==remote.snapshot.revision,reviewId};
  }
  async inspectReview(previewId:string){
    const remote=this.#remote;
    if(!remote)throw Error('项目服务尚未连接');
    const review=await remote.client.post<ChangeReview>('inspect-change-review',{previewId});
    if(remote!==this.#remote||review.expectedRevision!==remote.snapshot.revision||review.previewId!==previewId)
      throw Error('项目已变化，请重新审阅。');
    return review;
  }
  async declineReview(previewId:string){
    const remote=this.#remote;
    if(!remote)throw Error('项目服务尚未连接');
    await remote.client.post('decline-change-review',{previewId});
  }
  commitReview({previewId,expectedRevision,requestId}:ChangeReview){
    return this.#commitRemotePlan('commit-change-review',{previewId,expectedRevision,requestId},expectedRevision);
  }
  async bindRemote(client:ProjectClient,snapshot:RemoteProjectSnapshot,name:string,expected?:ProjectChoice):Promise<Workspace>{
    const reader=createProjectWorkspaceReader({immutableViews:true});
    const {snapshot:captured,workspace:parsed,prime}=await reader.open(snapshot).catch(error=>{
      if(this.#remote?.client!==client)client.disconnect?.();
      throw error;
    });
    const workspace=captured.defaultViewId?selectWorkspaceView(parsed,captured.defaultViewId):parsed;
    // Decoding can yield long enough for the user to enter more text. Do
    // the final check immediately before replacing this session's binding.
    if(expected){this.requireResolvedEdit();this.#check(expected,true);}
    // The service revision can outlive this page. Resuming does not write the
    // source file, so a later revision remains unsaved after a page reload.
    const previous=this.#remote?.client;
    const pending=client.pending();
    if(pending&&pending.path!=='commit'&&!/^commit-[a-z][a-z0-9-]*$/.test(pending.path))
      throw Error('待核对的请求类型无法识别，请保留当前数据。');
    prime(this.#digests);
    this.#remote={client,reader,snapshot:captured,name,openedFromFile:snapshot.openedFromFile===true,directFields:snapshot.capabilities?.directFieldIntent===true,directNodes:snapshot.capabilities?.directCanvasNode===true,directRecords:snapshot.capabilities?.directRecordCreation===true,directSources:snapshot.capabilities?.directSourceCreation===true,directLayers:snapshot.capabilities?.directLayerEdit===true,directLinks:snapshot.capabilities?.directCanvasLink===true,directOffsets:snapshot.capabilities?.directPositionOffset===true,directOffsetFreeze:snapshot.capabilities?.directPositionOffsetFreeze===true};
    if(pending)this.#remote.pending=pending.path==='commit'
      ?{kind:'action',path:'commit',request:pending.request as RemoteHistoryRequest}
      :{kind:'plan',path:pending.path,request:pending.request};
    if(previous&&previous.clientId!==client.clientId)previous.disconnect?.();
    this.#cutUncertain=false;this.#fileGeneration++;
    return workspace;
  }
  async bindRemoteFile(sessionId:string,handle:ProjectPickerHandle|undefined,bytes:Uint8Array,fileName?:string):Promise<void>{
    const remote=this.#remote;if(!remote||remote.client.sessionId!==sessionId)throw Error('项目已切换，无法绑定文件');
    remote.sourceChanges=trackFileChanges(remote.snapshot.workspace);remote.sourceName=remote.name;remote.copy=undefined;remote.file=undefined;
    if(!handle){remote.fileName=fileName;return;}
    const sha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',Uint8Array.from(bytes)))].map(byte=>byte.toString(16).padStart(2,'0')).join('');
    if(this.#remote!==remote)throw Error('项目已切换，无法绑定文件');
    remote.file={handle,sha256};remote.fileName=fileName;
  }
  #commitRemotePlan(path:string,input:unknown,revision:number,verify?:(workspace:Workspace)=>void){
    return this.#publish({kind:'plan',path,input,revision,verify});
  }

  // Actions and plans differ in admission and transport. Once sent, they
  // share the same projection, acknowledgement and uncertain-outcome rules.
  async #publish(submission:Submission):Promise<{state:ProjectHistoryState;workspace:Workspace}>{
    const remote=this.#remote,host=this.#host(),current=host.workspace;
    if(!remote)throw Error('项目服务尚未连接');
    if(remote.pending)throw new ProjectEditOutcomeError('unknown');
    if(submission.kind==='plan'){
      if(!current||host.readOnly||this.#writes.pending()||remote.snapshot.revision!==submission.revision)
        throw Error('工作区已变化，请重新预览。');
    }else{
      if(!current||host.readOnly||this.#writes.pending()||!matchesSnapshot(current,remote.snapshot))
        throw Error('工作区与项目服务不一致，请保留输入');
      if(submission.canCommit&&!submission.canCommit())throw Error('项目或输入已变化，草稿仍然保留，请重新操作。');
    }
    const encoded=new CommitWorkspaceText('projection',this.#digests),{client,snapshot}=remote;
    let received:PendingSubmission|undefined;
    let result:RemoteCommitResult|undefined;
    const release=this.#beginWrite();
    this.#mutation++;
    try{
      if(submission.kind==='plan'){
        const {path,input}=submission;
        result=await client.commitPlan(path,input,snapshot,encoded);
        received={kind:'plan',path,request:submittedPlan(encoded,client,path,input)};
      }else{
        const reply=await client.commitAction(submission.action,snapshot,encoded);
        result=reply.result;
        received={kind:'action',path:'commit',request:reply.request};
      }
      // A newer draft may have arrived while this request was in flight.
      // Keep the write reservation and the old snapshot together until that
      // input has painted. Only then build and publish the checked projection.
      const frame=host.pendingInputFrame?.();
      if(frame)await frame;
      if(this.#remote!==remote)throw Error('项目会话已变化');
      let started=performance.now();
      const projection=await remote.reader.consume(result,encoded,current,()=>{
        if(host.yieldPublication&&performance.now()-started>=5)
          return host.yieldPublication().then(()=>{started=performance.now();});
      });
      const workspace=selectWorkspaceView(projection,current.view.id);
      if(this.#remote!==remote)throw Error('项目会话已变化');
      if(submission.kind==='plan')submission.verify?.(workspace);
      // Finish detached read models before releasing the write lease.
      // An optional preparation failure cannot change an accepted edit's outcome.
      if(host.prepareCatalog&&current){
        try{await host.prepareCatalog(workspace,current,started);}
        catch{/* The synchronous reader will build a fresh catalog. */}
        if(this.#remote!==remote)throw Error('项目会话已变化');
      }
      client.acknowledge(received.path,received.request,encoded);
      remote.snapshot=result;
      remote.name=result.name;
      if(result.status==='committed')rememberEdit(result.projectId,client.sessionId,result.revision);
      return {state:this.historyState()!,workspace};
    }catch(error){
      if(!received&&submission.kind==='plan'){
        const {path,input}=submission;
        if(error instanceof ProjectPlanExpired)client.acknowledge(path,submittedPlan(encoded,client,path,input),encoded);
        if(error instanceof ProjectPlanResultUnknown)received={kind:'plan',path,request:error.request};
      }else if(!received&&error instanceof ProjectResultUnknown){
        received={kind:'action',path:'commit',request:error.request};
      }
      if(!received)throw error;
      remote.pending=received;
      const outcome=result?.status==='committed'?'committed':'unknown';
      if(this.#remote===remote)this.#host().outcome(outcome);
      throw new ProjectEditOutcomeError(outcome,true);
    }finally{release();}
  }
  async previewCopy(request:CitationPreservingCopyRequest):Promise<ProjectCopyPreview>{
    const remote=this.#remote,host=this.#host();
    if(!remote||!host.workspace||host.readOnly||remote.pending)throw Error('当前项目尚未准备好');
    const choice=this.choice(),requestId=crypto.randomUUID();
    const result=await remote.client.post<Omit<ProjectCopyPreview,'request'|'requestId'>>('preview-copy',{expectedRevision:remote.snapshot.revision,requestId,request});
    if(this.#remote!==remote||!this.choiceCurrent(choice))throw Error('工作区已变化，请重新预览。');
    return {...result,request:structuredClone(request),requestId};
  }
  async commitCopy(preview:ProjectCopyPreview):Promise<{state:ProjectHistoryState;workspace:Workspace}>{
    const input={previewId:preview.previewId,expectedRevision:preview.revision,requestId:preview.requestId,request:preview.request};
    return this.#commitRemotePlan('commit-copy',input,preview.revision);
  }
  async previewDeletion(kind:'display',intent:unknown):Promise<ProjectDisplayDeletionPreview>;
  async previewDeletion(kind:'records',intent:unknown):Promise<ProjectRecordsDeletionPreview>;
  async previewDeletion(kind:'record',intent:unknown):Promise<ProjectRecordDeletionPreview>;
  async previewDeletion(kind:'relation',intent:unknown):Promise<ProjectRelationDeletionPreview>;
  async previewDeletion(kind:'display'|'records'|'record'|'relation',intent:unknown):Promise<ProjectDisplayDeletionPreview|ProjectRecordsDeletionPreview|ProjectRecordDeletionPreview|ProjectRelationDeletionPreview>{
    const remote=this.#remote,host=this.#host();if(!remote||!host.workspace||host.readOnly||remote.pending)throw Error('当前项目尚未准备好');
    const choice=this.choice(),requestId=crypto.randomUUID();
    const result=await remote.client.post<Omit<ProjectDisplayDeletionPreview,'requestId'>|Omit<ProjectRecordsDeletionPreview,'requestId'>|Omit<ProjectRecordDeletionPreview,'requestId'>|Omit<ProjectRelationDeletionPreview,'requestId'>>('preview-deletion',
      {kind,intent,requestId,expectedRevision:remote.snapshot.revision});
    if(this.#remote!==remote||!this.choiceCurrent(choice))throw Error('工作区已变化，请重新预览。');
    return {...result,requestId};
  }
  async commitDeletion(preview:DeletionTicket):Promise<{state:ProjectHistoryState;workspace:Workspace}>{
    const input=reviewedIntent(preview);
    return this.#commitRemotePlan('commit-deletion',input,preview.revision);
  }
  async previewParticipants(draft:RelationEntity,choices:Record<string,string>={}):Promise<ProjectParticipantPreview>{
    const remote=this.#remote,host=this.#host();if(!remote||!host.workspace||host.readOnly||remote.pending)throw Error('当前项目尚未准备好');
    const choice=this.choice(),requestId=crypto.randomUUID();
    const result=await remote.client.post<Omit<ProjectParticipantPreview,'requestId'>>('preview-participants',
      {intent:{draft,choices},requestId,expectedRevision:remote.snapshot.revision});
    if(this.#remote!==remote||!this.choiceCurrent(choice))throw Error('工作区已变化，请重新预览。');
    return {...result,requestId};
  }
  async commitParticipants(preview:ProjectParticipantPreview,resolutions?:Record<string,string>):Promise<{state:ProjectHistoryState;workspace:Workspace}>{
    if(!preview.ready&&(!preview.resolveOnCommit||!resolutions))throw Error('请先处理预览中的问题。');
    return this.#commitRemotePlan('commit-participants',{previewId:preview.previewId,expectedRevision:preview.revision,
      requestId:preview.requestId,intent:preview.intent,...(resolutions?{resolutions}:{})},preview.revision);
  }
  // Geometry is read only when an edit must turn an automatic placement
  // into a reviewed, manual layout. Do not copy it into the commit request.
  #arrangement(viewId:string,unplacedLayer?:string){
    const host=this.#host();
    return host.workspace?.view.id===viewId?host.editArrangement?.(host.workspace,unplacedLayer):undefined;
  }
  async previewCanvasNode(viewId:string,input:CanvasNodeCreationInput,expectedRevision:number,ownsInput?:()=>boolean):Promise<ProjectCanvasNodePreview>{
    const remote=this.#remote,choice=this.choice(),current=this.#host().workspace;
    if(!remote||remote.snapshot.revision!==expectedRevision)throw Error('画布已变化，请重新选择位置。');
    const requestId=crypto.randomUUID();
    const arrangement=input.target.kind==='existing'?this.#arrangement(viewId,input.target.layerId):undefined;
    if(!arrangement&&remote.directNodes&&remote.snapshot.capabilities?.directCanvasNode===true&&globalThis.crypto?.subtle){
      if(!current||this.#host().readOnly||current.view.id!==viewId||!matchesSnapshot(current,remote.snapshot)||ownsInput&&!ownsInput())throw Error('画布已变化，请重新选择位置。');
      const snapshot=remote.snapshot,intent=structuredClone({viewId,input});
      const plan=planWorkspaceNode(current,intent.input,requestId);
      const record=plan.input.graphOperations.find(operation=>operation.type==='record.upsert');
      if(!record||record.type!=='record.upsert')throw Error('节点计划无效');
      const expectedWorkspaceSha256=await snapshotSha256(snapshot);
      if(this.#remote!==remote||remote.snapshot!==snapshot||this.#host().workspace!==current||this.#host().readOnly||
        !this.choiceCurrent(choice)||!matchesSnapshot(current,snapshot)||ownsInput&&!ownsInput())
        throw Error('画布已变化，请重新选择位置。');
      const preview:ProjectCanvasNodePreview={direct:true,revision:expectedRevision,requestId,intent,record:record.value,
        recordId:plan.recordId,displayId:plan.displayId,layerId:plan.layerId,typeId:plan.typeId,expectedWorkspaceSha256};
      this.#directCanvasPlans.bind(preview,expectedWorkspaceSha256,{snapshot,workspace:current,choice,ownsInput});
      return preview;
    }
    const preview=await remote.client.post<Omit<CanvasNodePlan,'requestId'>&{previewId:string}>('preview-canvas-node',{expectedRevision,requestId,intent:{viewId,input},...(arrangement&&{arrangement})});
    if(this.#remote!==remote||this.#host().readOnly||!this.choiceCurrent(choice)||ownsInput&&!ownsInput())throw Error('画布已变化，请重新选择位置。');
    return {...preview,requestId};
  }
  async previewInitialLayer(viewId:string,projection:GraphProjection):Promise<ProjectInitialLayer>{
    const remote=this.#remote,choice=this.choice();if(!remote)throw Error('项目服务尚未连接');
    const result=await remote.client.post<ProjectInitialLayer>('preview-initial-layer',{expectedRevision:remote.snapshot.revision,viewId,projection});
    if(this.#remote!==remote||!this.choiceCurrent(choice))throw Error('工作区已变化，请重新打开图层编辑。');
    return result;
  }
  async previewLayerAction(viewId:string,initialPreviewId:string|undefined,action:LayerEditorAction,groupId?:string,ownsInput?:()=>boolean):Promise<ProjectLayerActionPreview>{
    const remote=this.#remote,choice=this.choice();if(!remote)throw Error('项目服务尚未连接');
    const requestId=crypto.randomUUID(),expectedRevision=remote.snapshot.revision;
    const intent={viewId,...(initialPreviewId?{initialPreviewId}:{}),...(groupId?{groupId}:{}),action};
    const {snapshot}=remote,{workspace}=this.#host();
    // New uninitialized views still need the authority's initial layer plan.
    // Confirmation, deletion and layout choices always use the reviewed path.
    if(remote.directLayers&&snapshot.capabilities?.directLayerEdit===true&&globalThis.crypto?.subtle&&
        workspace?.view.id===viewId&&Object.hasOwn(workspace.view,'authoredDisplay')&&isDirectLayerEdit(intent)){
      if(this.#host().readOnly||remote.pending||!matchesSnapshot(workspace,snapshot)||
        !this.#previewCurrent(choice,expectedRevision,ownsInput))throw Error('工作区已变化，请重新操作。');
      const preview:ProjectLayerActionPreview={direct:true,revision:expectedRevision,requestId,intent:structuredClone(intent),requiresConfirmation:[]};
      const expectedWorkspaceSha256=await snapshotSha256(snapshot);
      if(this.#remote!==remote||remote.snapshot!==snapshot||this.#host().workspace!==workspace||
        !this.#previewCurrent(choice,expectedRevision,ownsInput))throw Error('工作区已变化，请重新操作。');
      this.#directLayerPlans.bind(preview,expectedWorkspaceSha256,{snapshot,workspace,choice,ownsInput});
      return preview;
    }
    const arrangement=action.type==='set-layout'?this.#arrangement(viewId):undefined;
    const preview=await remote.client.post<Omit<ReviewedLayerPlan,'requestId'>>('preview-layer-action',{expectedRevision,requestId,intent,...(arrangement&&{arrangement})});
    if(this.#remote!==remote||preview.revision!==expectedRevision||remote.snapshot.revision!==expectedRevision||
        !this.#previewCurrent(choice,preview.revision,ownsInput))throw Error('工作区已变化，请重新操作。');
    return {...preview,requestId};
  }
  async previewSchemaMigration(intent:ProjectSchemaMigrationPreview['intent']):Promise<ProjectSchemaMigrationPreview>{
    const remote=this.#remote,choice=this.choice();if(!remote)throw Error('项目服务尚未连接');
    const requestId=crypto.randomUUID();
    const preview=await remote.client.post<Omit<ProjectSchemaMigrationPreview,'requestId'>>('preview-schema-migration',{expectedRevision:remote.snapshot.revision,requestId,intent});
    if(this.#remote!==remote||!this.choiceCurrent(choice))throw Error('工作区已变化，请重新检查影响。');
    return {...preview,requestId};
  }
  async previewRecordCreation(intent:RecordCreationIntent,ownsInput?:()=>boolean):Promise<ProjectRecordCreationPreview>{
    const remote=this.#remote,choice=this.choice(),current=this.#host().workspace;if(!remote)throw Error('项目服务尚未连接');
    const requestId=crypto.randomUUID();
    if(remote.directRecords&&remote.snapshot.capabilities?.directRecordCreation===true&&globalThis.crypto?.subtle){
      if(!current||this.#host().readOnly||remote.pending||!matchesSnapshot(current,remote.snapshot)||ownsInput&&!ownsInput())
        throw Error('工作区已变化，请重新操作。');
      const snapshot=remote.snapshot,capturedIntent=structuredClone(intent),expected=expectedRecordCreation(current,capturedIntent,requestId);
      const expectedWorkspaceSha256=await snapshotSha256(snapshot);
      if(this.#remote!==remote||remote.snapshot!==snapshot||this.#host().workspace!==current||this.#host().readOnly||
        !this.choiceCurrent(choice)||!matchesSnapshot(current,snapshot)||ownsInput&&!ownsInput())throw Error('工作区已变化，请重新操作。');
      const preview:ProjectRecordCreationPreview={direct:true,revision:snapshot.revision,requestId,intent:capturedIntent,
        record:expected.record,typeId:expected.record.typeId,...(expected.layerId?{layerId:expected.layerId}:{}),expectedWorkspaceSha256};
      this.#directRecordPlans.bind(preview,expectedWorkspaceSha256,{snapshot,workspace:current,choice,ownsInput,expected:structuredClone(expected)});
      return preview;
    }
    if(ownsInput&&!ownsInput())throw Error('工作区已变化，请重新操作。');
    const preview=await remote.client.post<Omit<RecordCreationPlan,'requestId'>&{previewId:string}>('preview-record-creation',{expectedRevision:remote.snapshot.revision,requestId,intent});
    if(this.#remote!==remote||!this.choiceCurrent(choice)||ownsInput&&!ownsInput())throw Error('工作区已变化，请重新操作。');
    return {...preview,requestId};
  }
  // A version alone cannot detect a replacement with the same revision.
  // Couple the candidate list to the digest of the exact server read.
  async verifiedCanvasTarget(source:string,target:string){
    const remote=this.#remote,choice=this.choice(),host=this.#host(),current=host.workspace;
    const participants=[source,target];
    if(!remote?.snapshot.capabilities?.verifiedRelationCandidates||!globalThis.crypto?.subtle){
      const baseline=await this.verifiedSnapshot();
      if(!this.choiceCurrent(choice)||!Array.isArray(baseline.relations))throw Error('工作区已变化，请重新选择。');
      return {baseline,candidates:relationCandidatesFor(baseline.relations,participants,true)};
    }
    if(remote.pending)throw new ProjectEditOutcomeError('unknown');
    const {snapshot}=remote;
    if(!current||host.readOnly||!matchesSnapshot(current,snapshot))throw Error('工作区已变化，请重新选择。');
    const [digest,result]=await Promise.all([snapshotSha256(snapshot),
      remote.client.post<{workspaceSha256:string;candidates:RelationEntity[]}>('relation-candidates',{
        expectedRevision:snapshot.revision,participants,canvas:true,verifyWorkspace:true,
      })]);
    if(this.#remote!==remote||remote.snapshot!==snapshot||remote.pending||this.#host().workspace!==current||
        this.#host().readOnly||!this.choiceCurrent(choice)||!matchesSnapshot(current,snapshot)||
        result.workspaceSha256!==digest||!Array.isArray(result.candidates))throw Error('工作区已变化，请重新选择。');
    return {baseline:snapshot.workspace,candidates:result.candidates};
  }
  async relationCandidates(participants:string[],canvas:boolean):Promise<RelationEntity[]>{
    const remote=this.#remote,choice=this.choice();if(!remote)throw Error('项目服务尚未连接');
    const result=await remote.client.post<RelationEntity[]>('relation-candidates',{expectedRevision:remote.snapshot.revision,participants,canvas});
    if(this.#remote!==remote||!this.choiceCurrent(choice))throw Error('工作区已变化，请重新选择。');
    return result;
  }
  async commitRecordCreation(preview:ProjectRecordCreationPreview){
    if(preview.direct===true||this.#directRecordPlans.has(preview)){
      const captured=this.#directRecordPlans.match(preview),remote=this.#remote;
      if(!captured||!remote||remote.snapshot!==captured.snapshot||
        this.#host().workspace!==captured.workspace||!this.choiceCurrent(captured.choice)||!matchesSnapshot(captured.workspace,captured.snapshot)||
        captured.ownsInput&&!captured.ownsInput())throw Error('工作区已变化，请重新操作。');
      const request={...captured.request,expected:captured.expected};
      return this.#commitRemotePlan('commit-record-creation',request,preview.revision,
        workspace=>verifyDirectRecordCreation(workspace,request));
    }
    return this.#commitRemotePlan('commit-record-creation',reviewedIntent(preview),preview.revision);
  }
  async previewRelationCreation(intent:ProjectRelationCreationIntent):Promise<ProjectRelationCreationPreview>{
    const remote=this.#remote,choice=this.choice();if(!remote)throw Error('项目服务尚未连接');
    const requestId=crypto.randomUUID();
    const preview=await remote.client.post<Omit<ProjectRelationCreationPreview,'requestId'>>('preview-relation-creation',{expectedRevision:remote.snapshot.revision,requestId,intent});
    if(this.#remote!==remote||!this.choiceCurrent(choice))throw Error('工作区已变化，请重新操作。');
    return {...preview,requestId};
  }
  async commitRelationCreation(preview:ProjectRelationCreationPreview){
    return this.#commitRemotePlan('commit-relation-creation',reviewedIntent(preview),preview.revision);
  }
  async previewPositionOffset(intent:ProjectPositionOffsetIntent,ownsInput?:()=>boolean):Promise<ProjectPositionOffsetPreview>{
    const remote=this.#remote,choice=this.choice();if(!remote)throw Error('项目服务尚未连接');
    const requestId=crypto.randomUUID();
    const current=this.#host().workspace,snapshot=remote.snapshot;
    if(remote.directOffsets&&snapshot.capabilities?.directPositionOffset===true&&globalThis.crypto?.subtle){
      if(!current||this.#host().readOnly||!this.#previewCurrent(choice,snapshot.revision,ownsInput)||!matchesPositionSnapshot(current,snapshot))
        throw Error('工作区已变化，请重新移动。');
      const captured=structuredClone(intent),positions=directPositionTargets(current,captured,remote.directOffsetFreeze&&snapshot.capabilities?.directPositionOffsetFreeze===true);
      if(positions){
        const expectedWorkspaceSha256=await snapshotSha256(snapshot);
        if(this.#remote!==remote||remote.snapshot!==snapshot||this.#host().workspace!==current||this.#host().readOnly||
          !this.#previewCurrent(choice,snapshot.revision,ownsInput)||!matchesPositionSnapshot(current,snapshot))
          throw Error('工作区已变化，请重新移动。');
        const preview:ProjectPositionOffsetPreview={direct:true,revision:snapshot.revision,requestId,intent:captured,positions,requiresConfirmation:[],expectedWorkspaceSha256};
        this.#directOffsetPlans.bind(preview,expectedWorkspaceSha256,{snapshot,workspace:current,choice,ownsInput});
        return preview;
      }
    }
    const arrangement=this.#arrangement(intent.viewId);
    const preview=await remote.client.post<Omit<Extract<ProjectPositionOffsetPreview,{previewId:string}>,'requestId'>>('preview-position-offset',{expectedRevision:remote.snapshot.revision,requestId,intent,...(arrangement&&{arrangement})});
    if(this.#remote!==remote||!this.#previewCurrent(choice,preview.revision,ownsInput))throw Error('工作区已变化，请重新移动。');
    return {...preview,requestId};
  }
  async commitPositionOffset(preview:ProjectPositionOffsetPreview,confirmManualLayout=false){
    if(preview.direct===true||this.#directOffsetPlans.has(preview)){
      const captured=this.#directOffsetPlans.match(preview),remote=this.#remote;
      if(!captured||!remote||remote.snapshot!==captured.snapshot||
        this.#host().workspace!==captured.workspace||this.#host().readOnly||!this.#previewCurrent(captured.choice,preview.revision,captured.ownsInput)||
        !matchesPositionSnapshot(captured.workspace,captured.snapshot))throw Error('工作区已变化，请重新移动。');
      return this.#commitRemotePlan('commit-position-offset',captured.request,preview.revision,workspace=>{
        verifyDirectPositionOffset(workspace,captured.request.intent);
        const host=this.#host(),choice=captured.choice;
        if(this.#remote!==remote||remote.snapshot!==captured.snapshot||host.workspace!==captured.workspace||host.readOnly||
          host.sessionId!==choice.sessionId||host.cacheKey!==choice.cacheKey||host.revision!==choice.revision||
          (captured.ownsInput?!captured.ownsInput():host.draftRevision!==choice.draftRevision)||!matchesPositionSnapshot(captured.workspace,captured.snapshot))
          throw Error('项目或输入已变化，请保留输入并核对结果。');
      });
    }
    return this.#commitRemotePlan('commit-position-offset',{...reviewedIntent(preview),confirmManualLayout},preview.revision);
  }
  async previewDisplayMove(viewId:string,operation:NodeDisplayMoveOp):Promise<ProjectDisplayMovePreview>{
    const remote=this.#remote,choice=this.choice();if(!remote)throw Error('项目服务尚未连接');
    const requestId=crypto.randomUUID(),intent={viewId,operation};
    const arrangement=this.#arrangement(viewId);
    const preview=await remote.client.post<Omit<ProjectDisplayMovePreview,'requestId'>>('preview-display-move',{expectedRevision:remote.snapshot.revision,requestId,intent,...(arrangement&&{arrangement})});
    if(this.#remote!==remote||!this.choiceCurrent(choice))throw Error('工作区已变化，请重新预览移动。');
    return {...preview,requestId};
  }
  async commitDisplayMove(preview:ProjectDisplayMovePreview,confirmManualLayout=false){
    return this.#commitRemotePlan('commit-display-move',{...reviewedIntent(preview),confirmManualLayout},preview.revision);
  }
  async schemaImpact(typeId:string,removed:string[]):Promise<{impacts:SchemaStyleImpact[];uninspectable:string[]}>{
    const remote=this.#remote,choice=this.choice();if(!remote)throw Error('项目服务尚未连接');
    const result=await remote.client.post<{impacts:SchemaStyleImpact[];uninspectable:string[]}>('schema-impact',{expectedRevision:remote.snapshot.revision,typeId,removed});
    if(this.#remote!==remote||!this.choiceCurrent(choice))throw Error('工作区已变化，请重新检查影响。');
    return result;
  }
  async commitSchemaMigration(preview:ProjectSchemaMigrationPreview){
    return this.#commitRemotePlan('commit-schema-migration',reviewedIntent(preview),preview.revision);
  }
  async commitLayerVisibility(viewId:string,action:Extract<LayerEditorAction,{type:'visibility'}>){
    const remote=this.#remote;if(!remote)throw Error('项目服务尚未连接');
    const expectedRevision=remote.snapshot.revision;
    return this.#commitRemotePlan('commit-layer-visibility',{expectedRevision,requestId:crypto.randomUUID(),intent:{viewId,action}},expectedRevision);
  }
  async commitLayerAction(preview:ProjectLayerActionPreview,confirmManualLayout=false){
    if(preview.direct===true||this.#directLayerPlans.has(preview)){
      const captured=this.#directLayerPlans.match(preview);
      if(!captured||confirmManualLayout||this.#remote?.snapshot!==captured.snapshot||
        this.#host().workspace!==captured.workspace||!matchesSnapshot(captured.workspace,captured.snapshot)||
        !this.#previewCurrent(captured.choice,captured.publicPlan.revision,captured.ownsInput))throw Error('工作区已变化，请重新操作。');
      return this.#commitRemotePlan('commit-layer-action',captured.request,preview.revision,
        workspace=>verifyDirectLayerEdit(workspace,captured.request.intent));
    }
    return this.#commitRemotePlan('commit-layer-action',{...reviewedIntent(preview),confirmManualLayout},preview.revision);
  }
  async previewViewAction(input:{kind:'remove-layer';viewId:string;layerId:string;config:unknown}|{kind:'move-display';viewId:string;operation:unknown}):Promise<{blockers?:string[];removal?:ProjectLayerRemovalSummary;move?:ReturnType<typeof previewNodeDisplayMove>}>{
    const remote=this.#remote,choice=this.choice();if(!remote)throw Error('项目服务尚未连接');
    const result=await remote.client.post<{blockers?:string[];removal?:ProjectLayerRemovalSummary;move?:ReturnType<typeof previewNodeDisplayMove>}>('preview-view-action',{...input,expectedRevision:remote.snapshot.revision});
    if(this.#remote!==remote||!this.choiceCurrent(choice))throw Error('工作区已变化，请重新预览。');
    return result;
  }
  async commitCanvasNode(preview:ProjectCanvasNodePreview):Promise<{state:ProjectHistoryState;workspace:Workspace}>{
    if(preview.direct===true||this.#directCanvasPlans.has(preview)){
      const captured=this.#directCanvasPlans.match(preview),remote=this.#remote;
      if(!captured||!remote||remote.snapshot!==captured.snapshot||
        this.#host().workspace!==captured.workspace||!this.choiceCurrent(captured.choice)||!matchesSnapshot(captured.workspace,captured.snapshot)||
        captured.ownsInput&&!captured.ownsInput())
        throw Error('画布已变化，请重新选择位置。');
      const expected=captured.publicPlan;
      return this.#commitRemotePlan('commit-canvas-node',captured.request,preview.revision,
        workspace=>verifyDirectCanvasNode(workspace,captured.request,expected));
    }
    return this.#commitRemotePlan('commit-canvas-node',reviewedIntent(preview),preview.revision);
  }
  async previewInstanceImport(content:unknown):Promise<ProjectInstanceImportPreview>{
    const remote=this.#remote,host=this.#host();if(!remote||!host.workspace||host.readOnly||remote.pending)throw Error('当前项目尚未准备好');
    const choice=this.choice(),requestId=crypto.randomUUID();
    const result=await remote.client.post<Omit<ProjectInstanceImportPreview,'requestId'>>('preview-instance-import',
      {intent:{content},requestId,expectedRevision:remote.snapshot.revision});
    if(this.#remote!==remote||!this.choiceCurrent(choice))throw Error('工作区已变化，请重新预览。');
    return {...result,requestId};
  }
  /** Accepted field values need no user decision. Only opt in on a
   * connection that negotiated the operation and still advertises it. */
  async publishFieldInput(intent:FieldIntent,ownsInput?:()=>boolean){
    const remote=this.#remote;
    if(ownsInput&&!ownsInput())throw Error('工作区已变化，请重新操作。');
    if(ownsInput&&remote?.directFields&&remote.snapshot.capabilities?.directFieldIntent===true){
      const expectedRevision=remote.snapshot.revision;
      return this.#commitRemotePlan('commit-field-intent',
        {expectedRevision,requestId:crypto.randomUUID(),intent,direct:true},expectedRevision);
    }
    const preview=await this.previewFieldIntent(intent,ownsInput);
    if(ownsInput&&!ownsInput())throw Error('工作区已变化，请重新操作。');
    return this.commitFieldIntent(preview);
  }
  async previewFieldIntent(intent:FieldIntent,ownsInput?:()=>boolean):Promise<ProjectFieldIntentPreview>{
    const remote=this.#remote,host=this.#host();if(!remote||!host.workspace||host.readOnly||remote.pending)throw Error('当前项目尚未准备好');
    const choice=this.choice(),requestId=crypto.randomUUID();
    const result=await remote.client.post<Omit<ProjectFieldIntentPreview,'requestId'>>('preview-field-intent',{intent,requestId,expectedRevision:remote.snapshot.revision});
    if(this.#remote!==remote||!this.#previewCurrent(choice,result.revision,ownsInput))throw Error('工作区已变化，请重新操作。');
    return {...result,requestId};
  }
  async commitFieldIntent(preview:ProjectFieldIntentPreview):Promise<{state:ProjectHistoryState;workspace:Workspace}>{
    return this.#commitRemotePlan('commit-field-intent',reviewedIntent(preview),preview.revision);
  }
  /** The form can allocate a new ID locally. Keep the request private so
   * changing a draft or supplying a different ID cannot redirect the write. */
  async prepareSourceCreation(title:string,location:string){
    const remote=this.#remote,choice=this.choice(),current=this.#host().workspace;
    if(!remote||!current||this.#host().readOnly||remote.pending)throw Error('当前项目尚未准备好');
    const intent:SourceCreationRequest['intent']={kind:'source-save',value:{title,locator:'uri',location}};
    if(!remote.directSources||remote.snapshot.capabilities?.directSourceCreation!==true||!globalThis.crypto?.subtle){
      const preview=await this.previewSourceAuthoring(intent);
      const id=preview.summary.sourceId;if(!id)throw Error('来源身份不可用');
      return Object.freeze({id,commit:()=>this.commitSourceAuthoring(preview)});
    }
    const snapshot=remote.snapshot,requestId=crypto.randomUUID();
    const expectedWorkspaceSha256=await snapshotSha256(snapshot);
    const request={direct:true,expectedRevision:snapshot.revision,requestId,expectedWorkspaceSha256,intent};
    return Object.freeze({id:`source:${requestId}`,commit:async()=>{
      if(this.#remote!==remote||remote.snapshot!==snapshot||this.#host().workspace!==current||
        !this.choiceCurrent(choice)||!matchesSnapshot(current,snapshot))throw Error('工作区已变化，请重新操作。');
      return this.#commitRemotePlan('commit-source-authoring',request,snapshot.revision,
        workspace=>verifyDirectSourceCreation(workspace,request));
    }});
  }
  async previewSourceAuthoring(intent:SourceAuthoringIntent):Promise<ProjectSourceAuthoringPreview>{
    const remote=this.#remote,host=this.#host();if(!remote||!host.workspace||host.readOnly||remote.pending)throw Error('当前项目尚未准备好');
    const choice=this.choice(),requestId=crypto.randomUUID();
    const result=await remote.client.post<Omit<ProjectSourceAuthoringPreview,'requestId'>>('preview-source-authoring',{intent,requestId,expectedRevision:remote.snapshot.revision});
    if(this.#remote!==remote||!this.choiceCurrent(choice))throw Error('工作区已变化，请重新操作。');
    return {...result,requestId};
  }
  async commitSourceAuthoring(preview:ProjectSourceAuthoringPreview):Promise<{state:ProjectHistoryState;workspace:Workspace}>{
    return this.#commitRemotePlan('commit-source-authoring',reviewedIntent(preview),preview.revision);
  }
  async commitInstanceImport(preview:ProjectInstanceImportPreview):Promise<{state:ProjectHistoryState;workspace:Workspace}>{
    return this.#commitRemotePlan('commit-instance-import',reviewedIntent(preview),preview.revision);
  }
  async previewLiveStyle(intent:LiveStyleIntent,groupId:string,ownsInput:()=>boolean):Promise<ProjectLiveStylePreview>{
    const remote=this.#remote,host=this.#host();if(!remote||!host.workspace||host.readOnly||remote.pending)throw Error('当前项目尚未准备好');
    const choice=this.choice(),requestId=crypto.randomUUID();
    const result=await remote.client.post<{unchanged:true;revision:number}|Omit<Extract<ProjectLiveStylePreview,{unchanged:false}>,'requestId'>>('preview-live-style',
      {intent,groupId,requestId,expectedRevision:remote.snapshot.revision});
    // A later queued style input may advance the draft revision while the
    // authority verifies this exact property. Keep the full workspace fence.
    const current=this.#host();
    if(this.#remote!==remote||!this.#workspaceCurrent(choice,current)||current.readOnly||remote.pending||
      current.workspace?.view.id!==intent.operation.viewId||result.revision!==remote.snapshot.revision||!ownsInput())
      throw Error('工作区已变化，请重新操作。');
    return result.unchanged?result:{...result,requestId};
  }
  async commitLiveStyle(preview:Extract<ProjectLiveStylePreview,{unchanged:false}>):Promise<{state:ProjectHistoryState;workspace:Workspace}>{
    return this.#commitRemotePlan('commit-live-style',reviewedIntent(preview),preview.revision);
  }
  async previewContext(intent:ContextIntent,groupId?:string,before?:unknown,ownsInput?:()=>boolean):Promise<ProjectContextPreview>{
    const remote=this.#remote,host=this.#host();if(!remote||!host.workspace||host.readOnly||remote.pending)throw Error('当前项目尚未准备好');
    const choice=this.choice(),requestId=crypto.randomUUID();
    const result=await remote.client.post<Omit<ProjectContextPreview,'requestId'>>('preview-context',
      {intent,...(groupId?{groupId}:{}),...(before!==undefined?{before}:{}),requestId,expectedRevision:remote.snapshot.revision});
    if(this.#remote!==remote||!this.#previewCurrent(choice,result.revision,ownsInput))throw Error('工作区已变化，请重新预览。');
    return {...result,requestId};
  }
  async commitContext(preview:ProjectContextPreview):Promise<{state:ProjectHistoryState;workspace:Workspace}>{
    if(!preview.previewId||!preview.intent||preview.unchanged)throw Error('专题预览不可提交');
    return this.#commitRemotePlan('commit-context',{previewId:preview.previewId,expectedRevision:preview.revision,requestId:preview.requestId,intent:preview.intent},preview.revision);
  }
  async previewCanvasLink(intent:CanvasLinkIntent,automatic?:{ownsInput:()=>boolean}):Promise<ProjectCanvasLinkPreview>{
    const remote=this.#remote,host=this.#host();if(!remote||!host.workspace||host.readOnly||remote.pending)throw Error('当前项目尚未准备好');
    const choice=this.choice(),requestId=crypto.randomUUID();
    if(automatic&&remote.directLinks&&remote.snapshot.capabilities?.directCanvasLink===true&&globalThis.crypto?.subtle&&!host.pendingDraft){
      const current=host.workspace,snapshot=remote.snapshot;
      if(!matchesSnapshot(current,snapshot)||!automatic.ownsInput())throw Error('项目或选择已变化，请重新选择两端。');
      const captured=structuredClone(intent);
      const plan=planWorkspaceLink(current,captured,requestId);
      if(plan){
        const expectedWorkspaceSha256=await snapshotSha256(snapshot);
        if(this.#remote!==remote||remote.snapshot!==snapshot||this.#host().workspace!==current||this.#host().readOnly||
          !this.choiceCurrent(choice,true)||!matchesSnapshot(current,snapshot)||!automatic.ownsInput())
          throw Error('项目或选择已变化，请重新选择两端。');
        const preview:ProjectCanvasLinkPreview={revision:snapshot.revision,requiresDetails:false,direct:true,requestId,intent:captured,expectedWorkspaceSha256};
        this.#directLinkPlans.bind(preview,expectedWorkspaceSha256,{snapshot,workspace:current,choice,ownsInput:automatic.ownsInput});
        return preview;
      }
    }
    const result=await remote.client.post<{revision:number;requiresDetails:true;roles:Record<string,string[]>}|{revision:number;requiresDetails:false;previewId:string;intent:CanvasLinkIntent}>('preview-canvas-link',
      {intent,requestId,expectedRevision:remote.snapshot.revision});
    if(this.#remote!==remote||!this.choiceCurrent(choice)||automatic&&!automatic.ownsInput())throw Error('项目或选择已变化，请重新选择两端。');
    return result.requiresDetails?result:{...result,requestId};
  }
  async commitCanvasLink(preview:Extract<ProjectCanvasLinkPreview,{requiresDetails:false}>):Promise<{state:ProjectHistoryState;workspace:Workspace}>{
    if(preview.direct===true||this.#directLinkPlans.has(preview)){
      const captured=this.#directLinkPlans.match(preview),remote=this.#remote;
      if(!captured||!remote||remote.snapshot!==captured.snapshot||
        this.#host().workspace!==captured.workspace||this.#host().readOnly||!this.choiceCurrent(captured.choice,true)||
        !matchesSnapshot(captured.workspace,captured.snapshot)||!captured.ownsInput())
        throw Error('项目或选择已变化，请重新选择两端。');
      return this.#commitRemotePlan('commit-canvas-link',captured.request,preview.revision,workspace=>{
        verifyDirectCanvasLink(workspace,captured.request);
        const host=this.#host(),choice=captured.choice;
        if(this.#remote!==remote||remote.snapshot!==captured.snapshot||host.workspace!==captured.workspace||host.readOnly||host.pendingDraft||
          host.sessionId!==choice.sessionId||host.cacheKey!==choice.cacheKey||host.revision!==choice.revision||host.draftRevision!==choice.draftRevision||
          !matchesSnapshot(captured.workspace,captured.snapshot)||!captured.ownsInput())
          throw Error('项目或输入已变化，请保留输入并核对结果。');
      });
    }
    const input=reviewedIntent(preview);
    return this.#commitRemotePlan('commit-canvas-link',input,preview.revision);
  }
  async previewRelationReference(intent:RelationReferenceIntent):Promise<ProjectRelationReferencePreview>{
    const remote=this.#remote,host=this.#host();if(!remote||!host.workspace||host.readOnly||remote.pending)throw Error('当前项目尚未准备好');
    const choice=this.choice(),requestId=crypto.randomUUID();
    const result=await remote.client.post<Omit<ProjectRelationReferencePreview,'requestId'>>('preview-relation-reference',
      {intent,requestId,expectedRevision:remote.snapshot.revision});
    if(this.#remote!==remote||!this.choiceCurrent(choice))throw Error('项目或选择已变化，请重新选择关系。');
    return {...result,requestId};
  }
  async commitRelationReference(preview:ProjectRelationReferencePreview):Promise<{state:ProjectHistoryState;workspace:Workspace}>{
    return this.#commitRemotePlan('commit-relation-reference',reviewedIntent(preview),preview.revision);
  }
  async previewFusion(intent:RecordFusionOperation):Promise<ProjectFusionPreview>{
    const remote=this.#remote,host=this.#host();if(!remote||!host.workspace||host.readOnly||remote.pending)throw Error('当前项目尚未准备好');
    const choice=this.choice(),requestId=crypto.randomUUID();
    const result=await remote.client.post<Omit<ProjectFusionPreview,'requestId'>>('preview-fusion',
      {intent,requestId,expectedRevision:remote.snapshot.revision});
    if(this.#remote!==remote||!this.choiceCurrent(choice))throw Error('项目或选择已变化，请重新比较。');
    return {...result,requestId};
  }
  async commitFusion(preview:ProjectFusionPreview):Promise<{state:ProjectHistoryState;workspace:Workspace}>{
    return this.#commitRemotePlan('commit-fusion',reviewedIntent(preview),preview.revision);
  }
  cutSelection(){
    return this.#remote?.cut?.selection??null;
  }
  #invalidateRemoteCut(path:string){const remote=this.#remote;if(!remote)return;remote.invalidation=(remote.invalidation??Promise.resolve()).then(async()=>{await remote.client.post(path,{});}).catch(error=>{remote.invalidationError=error;});}
  async #waitRemoteInvalidation(){const remote=this.#remote;if(!remote)return;await remote.invalidation;if(remote.invalidationError)throw Error('无法确认剪切状态，请恢复连接后重试。');}
  cancelCutPreview(){if(this.#remote?.cut)delete this.#remote.cut.preview;this.#invalidateRemoteCut('cancel-cut-preview');}
  cancelCut(){if(this.#cutUncertain)throw Error('粘贴结果尚未确认，请重新打开项目。');if(this.#remote){this.#remote.cut=undefined;this.#invalidateRemoteCut('cancel-cut');}}
  async markCut(viewId:string,displayIds:readonly string[],selectionKey:string){
    if(this.#remote){
      const remote=this.#remote,host=this.#host(),choice=this.choice();
      await this.#waitRemoteInvalidation();
      if(remote.pending)throw new ProjectEditOutcomeError('unknown');
      if(!host.workspace||host.readOnly||host.workspace.view.id!==viewId||host.selectionKey?.()!==selectionKey||!matchesSnapshot(host.workspace,remote.snapshot))throw Error('项目或选择已变化，请重新剪切。');
      const selection=await remote.client.post<CutClipboardSelection>('mark-cut',{expectedRevision:remote.snapshot.revision,viewId,displayIds});
      if(!this.choiceCurrent(choice)||this.#host().selectionKey?.()!==selectionKey)throw Error('项目或选择已变化，请重新剪切。');
      remote.cut={selection};return selection;
    }
    throw Error('项目服务尚未连接');
  }
  async previewCut(viewId:string,targets:readonly CutPasteTarget[],removeTransitions:readonly string[]=[]):Promise<CutPastePreview>{
    if(this.#remote){
      const remote=this.#remote,host=this.#host(),choice=this.choice(),requestId=crypto.randomUUID();
      await this.#waitRemoteInvalidation();
      if(!remote.cut||!host.workspace||host.workspace.view.id!==viewId)throw Error('请先剪切节点显示。');
      if(remote.pending)throw new ProjectEditOutcomeError('unknown');
      const result=await remote.client.post<Omit<CutPastePreview,'token'>&{previewId:string;revision:number;intent:unknown}>('preview-cut',
        {expectedRevision:remote.snapshot.revision,requestId,targetViewId:viewId,targets,removeTransitions});
      if(!this.choiceCurrent(choice)||this.#remote!==remote)throw Error('工作区已变化，请重新预览。');
      const token={previewId:result.previewId,expectedRevision:result.revision,requestId,intent:result.intent};remote.cut.preview=token;
      return {...result,token};
    }
    throw Error('项目服务尚未连接');
  }
  async confirmCut(viewId:string,preview:CutPastePreview,selectionKey:string,confirmManualLayout=false):Promise<{state:ProjectHistoryState;workspace:Workspace}>{
    if(this.#remote){
      const remote=this.#remote,host=this.#host(),current=host.workspace,cut=remote.cut;
      await this.#waitRemoteInvalidation();
      if(!cut||!current||current.view.id!==viewId||cut.preview!==preview.token||host.selectionKey?.()!==selectionKey)throw Error('工作区或选择已变化，请重新预览；剪切标记仍然保留。');
      if(remote.pending)throw new ProjectEditOutcomeError('unknown');
      try{
        const result=await this.#commitRemotePlan('commit-cut',{...preview.token,confirmManualLayout},remote.snapshot.revision);remote.cut=undefined;return result;
      }catch(error){if(error instanceof ProjectEditOutcomeError)this.#cutUncertain=true;throw error;}
    }
    throw Error('项目服务尚未连接');
  }
  #checkpointClient(){
    const remote=this.#remote,host=this.#host();
    if(!remote||!host.workspace||host.pendingDraft||remote.pending)throw Error('请先处理当前输入');
    return remote;
  }
  async listCheckpoints(){return this.#checkpointClient().client.get<ProjectCheckpointInfo[]>('checkpoints');}
  async createCheckpoint(name:string){const remote=this.#checkpointClient();return remote.client.post<ProjectCheckpointInfo>('checkpoint-create',
    {expectedRevision:remote.snapshot.revision,requestId:crypto.randomUUID(),name});}
  async importCheckpoint(input:Uint8Array){
    this.#checkpointClient();const {client,snapshot}=await ProjectClient.open(input);
    return {href:`?project-session=${encodeURIComponent(client.sessionId)}`,name:snapshot.name};
  }
  async exportCheckpoint(id:string,expectedRevision?:number){return this.#checkpointClient().client.postBytes('checkpoint-export',{id,...(expectedRevision===undefined?{}:{expectedRevision})});}
  async previewCheckpoint(id:string){const remote=this.#checkpointClient();return remote.client.post<ProjectCheckpointPreview>('checkpoint-preview',{id,expectedRevision:remote.snapshot.revision});}
  async restoreCheckpoint(preview:ProjectCheckpointPreview){
    const remote=this.#checkpointClient(),result=await remote.client.post<{sessionId:string;name:string}>('checkpoint-restore',{id:preview.id,expectedRevision:preview.revision});
    return {href:`?project-session=${encodeURIComponent(result.sessionId)}`,name:result.name};
  }
  async syncCurrent(key=this.#host().cacheKey):Promise<void>{
    this.requireResolvedEdit();
    const h=this.#host();if(!h.workspace||h.cacheKey!==key)throw Error('工作区已切换，请重新操作');
    if(!this.#remote)throw Error('项目服务尚未连接');
    if(this.#remote.pending)throw new ProjectEditOutcomeError('unknown');
    if(!matchesSnapshot(h.workspace,this.#remote.snapshot))throw Error('工作区与项目服务不一致，请保留输入');
  }
  async activateHistory():Promise<ProjectHistoryState>{
    const host=this.#host(),workspace=host.workspace;
    if(!workspace||host.readOnly)throw Error('当前工作区不能使用统一操作历史');
    if(this.#remote){
      if(!matchesSnapshot(workspace,this.#remote.snapshot))throw Error('工作区与项目服务不一致，请保留输入');
      return this.historyState()!;
    }
    throw Error('请连接本机项目服务');
  }
  /** The prior receipt can confirm this exact focus. The next write still
   * checks its revision, focus owner and target set at the authority. */
  async canCancelGroup(groupId:string):Promise<boolean>{
    this.requireResolvedEdit();
    if(this.#remote){
      if(confirmsEditGroup(this.#remote.snapshot,groupId))return true;
      try{await this.#remote.client.preview({expectedRevision:this.#remote.snapshot.revision,requestId:crypto.randomUUID(),action:{kind:'edit',groupId,cancelGroup:true,operations:[]}});return true;}
      catch(error){if(error instanceof Error&&error.message==='history group is no longer current')return false;throw error;}
    }
    throw Error('项目服务尚未连接');
  }
  edit(action:HistoryAction,canCommit?:()=>boolean){
    return this.#publish({kind:'action',action,canCommit});
  }
  async verifiedSnapshot():Promise<Readonly<Record<string,unknown>>>{
    if(this.#remote){
      const remote=this.#remote,host=this.#host(),current=host.workspace;
      if(remote.pending)throw new ProjectEditOutcomeError('unknown');
      if(!current||host.readOnly||!matchesSnapshot(current,remote.snapshot))throw Error('工作区已变化，请重新预览');
      const before=await remote.client.snapshot();
      if(before.revision!==remote.snapshot.revision||!sameValue(before.workspace,remote.snapshot.workspace))throw Error('工作区已变化，请重新预览');
      if(this.#remote!==remote)throw Error('项目会话已变化');
      return structuredClone(before.workspace);
    }
    throw Error('项目服务尚未连接');
  }
  /** Adopt a verified current history pair only while this exact client remains unchanged. */
  async refreshCurrent(canAdopt:()=>boolean):Promise<{state:ProjectHistoryState;workspace:Workspace}>{
    if(this.#remote){
      const remote=this.#remote,current=this.#host().workspace,choice=this.choice();
      if(!current||this.#writes.pending()||remote.pending||!canAdopt())throw Error('请先处理尚未生效的输入，草稿仍然保留。');
      const snapshot=await remote.client.snapshot();
      if(this.#remote!==remote||!this.choiceCurrent(choice,true)||!canAdopt())throw Error('项目或输入已变化，草稿仍然保留，请重新操作。');
      const captured=await remote.reader.open(snapshot);
      const workspace=selectWorkspaceView(captured.workspace,current.view.id);
      if(this.#remote!==remote||!this.choiceCurrent(choice,true)||!canAdopt())throw Error('项目或输入已变化，草稿仍然保留，请重新操作。');
      captured.prime(this.#digests);
      remote.snapshot=captured.snapshot;remote.name=captured.snapshot.name;return {state:this.historyState()!,workspace};
    }
    throw Error('项目服务尚未连接');
  }
  /** Resolve only this host's interrupted request while preserving the caller's unchanged draft. */
  async recoverEditOutcome(canAdopt:()=>boolean,{protectRevision=false}:{protectRevision?:boolean}={}):Promise<{state:ProjectHistoryState;workspace:Workspace;outcome:'committed'|'not-committed';focusContinues:boolean;previewExpired?:boolean;superseded?:boolean}>{
    if(this.#remote){
      const remote=this.#remote,current=this.#host().workspace,client=remote.client;
      const pending=remote.pending?.kind==='action'?remote.pending.request:undefined;
      const plan=remote.pending?.kind==='plan'?remote.pending:undefined;
      if(!current||this.#writes.pending()||!pending&&!plan||!canAdopt())throw Error('项目或输入已变化，草稿仍然保留。');
      const release=this.#beginWrite();
      try{
        let result:RemoteCommitResult;
        try{result=pending?await client.commit(pending):await client.commitPlan(plan!.path,plan!.request);}
        catch(error){
          if(pending&&error instanceof ProjectHistoryNotCommitted){
            if(error.projectId!==remote.snapshot.projectId)throw Error('无法核对原项目，请保留输入。');
            const latest=await client.snapshot();
            if(latest.projectId!==error.projectId||latest.revision<error.revision)throw Error('无法核对原修订，请保留输入。');
            // Run all the same draft and session checks as an unchanged
            // reply. Only acknowledge after the new workspace is valid.
            result={...latest,status:'unchanged'};
          }else{
            if(!(error instanceof ProjectPlanExpired)||!plan)throw error;
            const fresh=client.resumedPending?await client.freshClient():client;
            const snapshot=await fresh.snapshot();
            if(this.#remote!==remote||!canAdopt())throw Error('项目或输入已变化，草稿仍然保留。');
            const captured=await remote.reader.open(snapshot);
            const workspace=selectWorkspaceView(captured.workspace,current.view.id);
            if(this.#remote!==remote||!canAdopt())throw Error('项目或输入已变化，草稿仍然保留。');
            client.acknowledge(plan.path,plan.request);
            if(fresh!==client)client.disconnect?.();
            captured.prime(this.#digests);
            remote.client=fresh;remote.snapshot=captured.snapshot;remote.name=captured.snapshot.name;remote.pending=undefined;
            return {state:this.historyState()!,workspace,outcome:'not-committed',focusContinues:false,previewExpired:
              !usesDirectCommit(plan.path,(plan.request as {direct?:boolean}).direct===true)};
          }
        }
        if(this.#remote!==remote||!canAdopt())throw Error('项目或输入已变化，草稿仍然保留。');
        const later=result.status==='committed'?result.receipt?.committedRevision!==result.revision:result.revision!==(pending?.expectedRevision??(plan!.request as {expectedRevision?:number}).expectedRevision);
        const verify=recoveryVerifier(plan);
        if(later&&(protectRevision||verify))throw Error('其他操作已修改工作区，请保留输入并检查冲突。');
        const captured=await remote.reader.open(result);
        const workspace=selectWorkspaceView(captured.workspace,current.view.id);
        if(!later&&result.status==='committed')verify?.(workspace);
        const fresh=client.resumedPending?await client.freshClient():client;
        if(fresh!==client){const checked=await fresh.snapshot();if(checked.revision!==result.revision||!sameValue(checked.workspace,result.workspace))throw Error('项目再次发生变化，请保留输入并重新核对。');}
        if(this.#remote!==remote||!canAdopt())throw Error('项目或输入已变化，草稿仍然保留。');
        const fieldPlan=plan?.path==='commit-field-intent'?(plan.request as {intent?:FieldIntent}):undefined;
        const offsetPlan=verify&&plan?.path==='commit-position-offset'?plan?.request as {intent?:ProjectPositionOffsetIntent}:undefined;
        const focusContinues=!client.resumedPending&&result.status==='committed'&&!later&&(!!pending&&pending.action.kind==='edit'&&!!pending.action.groupId&&!pending.action.cancelGroup||!!fieldPlan?.intent?.groupId||!!offsetPlan?.intent?.groupId);
        client.acknowledge(pending?'commit':plan!.path,pending??plan!.request);
        if(fresh!==client)client.disconnect?.();
        captured.prime(this.#digests);
        remote.client=fresh;remote.snapshot=captured.snapshot;remote.name=captured.snapshot.name;remote.pending=undefined;
        if(plan?.path==='commit-cut'){remote.cut=undefined;this.#cutUncertain=false;}
        if(result.status==='committed')rememberEdit(result.projectId,fresh.sessionId,later?undefined:result.revision);
        return {state:this.historyState()!,workspace,outcome:result.status==='committed'?'committed':'not-committed',focusContinues,
          ...(later&&result.status==='committed'?{superseded:true}:{})};
      }finally{release();}
    }
    throw Error('项目服务尚未连接');
  }
  async open(bytes:Uint8Array,handle:ProjectPickerHandle|undefined,choice:ProjectChoice,fileName?:string):Promise<void>{
    if(this.#remote){
      this.requireResolvedEdit();this.#check(choice,true);
      const {client,snapshot}=await ProjectClient.open(bytes,fileName);
      this.#check(choice,true);
      await this.#host().adoptRemote(client,snapshot,snapshot.name,choice);
      await this.bindRemoteFile(client.sessionId,handle,bytes,fileName);
      return;
    }
    throw Error('请先连接本机项目服务');
  }
  /** Read the current source into an independent session. Recheck the choice
   * before and after file I/O, just as for the platform file picker. */
  async reopenSource(choice:ProjectChoice):Promise<void>{
    this.requireResolvedEdit();
    this.#check(choice,true);
    const file=this.#remote?.file;
    if(!file||!this.isActive())throw Error('请重新选择项目文件。');
    let source:File;
    try{source=await file.handle.getFile();}
    catch(error){
      if(error instanceof DOMException&&error.name==='NotFoundError'){
        file.issue='missing';
        throw Error('找不到原文件，请重新选择文件。');
      }
      throw Error('无法读取原文件，请检查文件权限或重新选择文件。');
    }
    await this.open(new Uint8Array(await source.arrayBuffer()),file.handle,choice,source.name);
  }
  requestWritePermission():Promise<boolean>{
    const file=this.#remote?.file;
    if(file&&!file.issue&&this.isActive())return file.handle.requestPermission?file.handle.requestPermission({mode:'readwrite'}).then(result=>result==='granted'):Promise.resolve(true);
    return Promise.resolve(false);
  }
  async save(choice:ProjectChoice,permission:Promise<boolean>):Promise<{saved:boolean;reason?:'changed'|'unconfirmed';backup?:string}>{
    if(this.#remote){
      const remote=this.#remote,file=remote.file;
      if(!file||file.issue||!this.isActive()||remote.snapshot.readOnly)throw Error('无法直接写回原文件，请下载项目副本');
      if(!await permission)throw Error('未获得文件写入权限，请下载项目副本');
      const host=this.#check(choice,true);
      if(remote.pending||!host.workspace||!matchesSnapshot(host.workspace,remote.snapshot))throw Error('项目状态尚未确认，请先检查输入');
      const snapshot=remote.snapshot;
      const output=await remote.client.export(snapshot.revision);
      const outputSha=[...new Uint8Array(await crypto.subtle.digest('SHA-256',Uint8Array.from(output.bytes)))].map(byte=>byte.toString(16).padStart(2,'0')).join('');
      this.#check(choice,true);
      const db=await openProjectBackupDatabase();
      try{
        const target=browserProjectFileTarget(file.handle,db);this.#check(choice,true);
        const result=await target.replaceWithChecks!(file.sha256,output.bytes);
        if(result.backup)file.backup=result.backup;
        if(result.status==='conflict'){
          file.issue=result.actual===null?'missing':'changed';
          throw new ProjectSourceChangedError(file.sha256,result.actual,result.backup);
        }
        file.sha256=outputSha;file.written=true;
        if(this.#remote!==remote||remote.file!==file)return {saved:false,reason:'unconfirmed',backup:result.backup};
        remote.sourceChanges=trackFileChanges(snapshot.workspace);remote.sourceName=snapshot.name;
        return this.choiceCurrent(choice,true)&&remote.snapshot.revision===output.revision?{saved:true,backup:result.backup}:{saved:false,reason:'changed',backup:result.backup};
      }catch(error){
        if(error instanceof ProjectWriteError){
          if(error.backup)file.backup=error.backup;
          if(error.outcome==='unknown')file.issue='unknown';
        }
        throw error;
      }
      finally{db.close();}
    }
    throw Error('项目服务尚未连接');
  }
  async download(choice:ProjectChoice,filename:string):Promise<void>{
    if(this.#remote){
      const remote=this.#remote,h=this.#check(choice,true);
      if(remote.pending||!h.workspace||!matchesSnapshot(h.workspace,remote.snapshot))throw Error('项目状态尚未确认，请先检查输入');
      const snapshot=remote.snapshot;
      const output=await remote.client.export(snapshot.revision);
      this.#check(choice,true);
      if(remote!==this.#remote||remote.snapshot.revision!==output.revision)throw Error('工作区在准备文件时发生变化，请重试');
      const url=URL.createObjectURL(new Blob([output.bytes.slice().buffer as ArrayBuffer],{type:'application/octet-stream'}));
      const anchor=document.createElement('a');anchor.href=url;anchor.download=filename;
      try{
        anchor.click();
        // A browser download is only a request. Never advance the original file's clean revision.
        remote.copy=trackProjectCopy(filename,snapshot.workspace);remote.copyName=remote.name;
      }finally{setTimeout(()=>URL.revokeObjectURL(url),1000);}
      return;
    }
    throw Error('项目服务尚未连接');
  }
  async downloadBackup(filename:string):Promise<void>{
    if(this.#remote){
      const file=this.#remote.file,backup=file?.backup;
      if(!backup||!this.isActive())throw Error('原文件备份不可用');
      const db=await openProjectBackupDatabase();let bytes:Uint8Array;
      try{bytes=await readProjectBackup(db,backup);}finally{db.close();}
      if(this.#remote?.file!==file||!this.isActive())throw Error('原文件已切换，请重新选择备份。');
      const url=URL.createObjectURL(new Blob([bytes.slice().buffer as ArrayBuffer],{type:'application/octet-stream'}));
      const anchor=document.createElement('a');anchor.href=url;anchor.download=filename;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return;
    }
    throw Error('项目服务尚未连接');
  }
  dispose():void{this.#digests.close();this.#remote?.client.disconnect?.();this.#remote=undefined;this.#cutUncertain=false;this.#fileGeneration++;}

}
