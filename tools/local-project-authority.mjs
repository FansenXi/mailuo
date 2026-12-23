import {committedWorkspace, workspaceDigest} from './commit-workspace.mjs';
import {randomUUID, createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {createEmptyProject, decodeProject, decodeSessionProject, encodeProject, projectOpeningView, replaceEditedProjectWorkspace, replaceProjectWorkspace, convertWorkspaceToCurrentProject} from '../dist/project-files/src/project-codec.js';
import {HistoryBaselineChanged, activeEditBaselineForSession, digestWorkspaceSession, createWorkspaceHistoryApi, digestHistoryRequest} from '../dist/workspace-commands/src/workspace-history.js';
import {sameValue} from '../dist/workspace-commands/src/value-equality.js';
import {requireJsonValue} from '../dist/workspace-commands/src/versioned-batch.js';
import {CutPasteHistoryController} from '../dist/workspace-commands/src/cut-paste-history.js';
import {inspectAuthoredDisplay} from '../dist/view-engine/src/index.js';
import {planRelationParticipantEdit} from '../dist/workspace-commands/src/index.js';
import {workspaceStartingViews} from '../dist/workspace-commands/src/structural-view-plan.js';
import {isDirectLayerEdit} from '../dist/workspace-commands/src/layer-intent.js';
import {inspectLiveContextPin} from '../dist/workspace-commands/src/live-context-pin.js';
import {planDirectCanvasLink} from '../dist/workspace-commands/src/canvas-link.js';
import {canvasNodeRequestIds} from '../dist/workspace-commands/src/canvas-node-create.js';
import {resolvePresentation, resolveRecordLabel} from '../dist/presentation-engine/src/index.js';
import {HistoryReadBeforePublishError, createNodeWorkspaceHistoryStore} from './workspace-history-node-store.mjs';
import {createProjectCheckpoints} from './project-checkpoints.mjs';
import {planSourceSave} from './field-intent-plan.mjs';
import {relationContext} from './project-client/relation-context.mjs';
import {planChangeSet, changeSummary} from './project-change-set.mjs';
import {reviewChanges} from './project-change-review.mjs';
import {plannedReceiptKinds} from './project-operation-routes.mjs';
import {authoredLayerModeOf, planAuthoredLayerLayout} from '../dist/view-engine/src/authored-layer-layout.js';
import {projectSessionIds, readSessionSource, sessionListing, listingFailure, coldProjectListings, updateSessionName} from './project-directory.mjs';
import {readLayerGeometry, projectSession, fieldFocus, planFieldAction, planLayerAction, planRecordCreationAction, planCanvasNodeAction, planPositionOffset} from './project-edit-plans.mjs';
import {captureVisibility, captureWorkspaceRequest, captureDirectSourceCreation, captureDirectCanvasNode, captureDirectCanvasLink, captureDirectPositionOffset, captureDirectRecordCreation} from './project-edit-requests.mjs';
import {registerPreview, preparePreview, preparedPreview} from './project-preview-store.mjs';
import {previewCopy, previewDeletion, previewRecordCreation, previewFusion, previewCanvasNode} from './project-record-previews.mjs';
import {canvasLinkAction, previewParticipants, previewRelationCreation, relationCandidates, previewCanvasLink, previewRelationReference} from './project-relation-previews.mjs';
import {previewPositionOffset, previewDisplayMove, previewLayerAction, previewViewAction, previewInitialLayer, previewLiveStyle} from './project-view-previews.mjs';
import {previewContext, previewInstanceImport, previewFieldIntent, previewSourceAuthoring, schemaImpact, previewSchemaMigration} from './project-content-previews.mjs';

export {offsetMatchesFocus} from './project-edit-plans.mjs';
export {projectSessionIds};
const confirmationKinds=new Set(['position-offset','display-move','cut','layer-action']);
const workspaceBoundModes=new Set(['direct-canvas-node','direct-canvas-link','direct-position-offset','direct-record-creation','direct-source-creation','direct-layer-edit']);
const encoder = new TextEncoder();
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const clone = value => structuredClone(value);
const serviceCapabilities=()=>({directFieldIntent:true,directCanvasNode:true,directRecordCreation:true,directSourceCreation:true,directLayerEdit:true,directCanvasLink:true,verifiedRelationCandidates:true,directPositionOffset:true,directPositionOffsetFreeze:true});
// Only the local HTTP adapter can pass these symbols. Every workspace given to
// authorityReply comes directly from this authority's history API, which has
// already validated and deeply frozen it. The adapter immediately serializes
// the result; ordinary authority callers retain detached, mutable replies.
export const httpWorkspaceReply=Symbol('http workspace reply');
export const httpWorkspaceDeltaReply=Symbol('http workspace delta reply');
function authorityReply(current,result,format){
  const http=format===httpWorkspaceReply||format===httpWorkspaceDeltaReply;
  const encoding=format===httpWorkspaceDeltaReply?'delta-v1':format===httpWorkspaceReply?undefined:format;
  return committedWorkspace(current,result,encoding,http?value=>value:undefined);
}

// Confirm only this writer's most recent group. A snapshot or a replay
// cannot prove that the calling client owns the top of the undo stack.
function continuingGroup(api,result,action){
  if(action?.kind!=='edit'||!action.groupId||action.cancelGroup||result.receipt.replayed)return;
  const {session}=result;
  try{
    if(activeEditBaselineForSession(api,session,action.groupId,session.revision))
      return {activeEditGroupId:action.groupId};
  }catch{
    // Publication has already succeeded. If the baseline cannot be
    // restored, let the next preview surface the exact validation error.
  }
}
// A connected project needs its identity and access mode, not a second
// workspace plus all attachments. Reopen only the original, verified source
// when an export has to preserve those attachments.
function sourceReader(directory,sha256){
  return async()=>{
    const bytes=await readFile(join(directory,'source.mlproj'));
    if(hash(bytes)!==sha256)throw Error('项目来源校验失败');
    return decodeProject(bytes);
  };
}
function bindProject(directory,project,metadata,sha256,store){
  const {projectId,name,defaultViewId}=project.manifest;
  return {directory,manifest:{projectId,name,defaultViewId},documentId:project.workspace.id,
    readOnly:project.unverifiedResources.length>0,loadProject:sourceReader(directory,sha256),metadata,store};
}
function editingSession(binding){
  return {...binding,currentRevision:0,clients:new Map(),closing:new Set(),cuts:new Map(),unchanged:new Map(),previews:new Map(),queue:Promise.resolve()};
}
// Staging has no publication or user-visible side effects. A previous
// verified generation can save the first read, never the final CAS or
// no-op check. If staging fails, check for a concurrent writer's receipt
// before reporting a stale error. Never retry a publication here.
async function prepareCommit(session,{workspaceId,expectedRevision,requestId},stage){
  const candidate=session.store.commitCandidate(workspaceId,expectedRevision,requestId);
  if(!candidate)return stage();
  try{return await stage(candidate);}
  catch(error){
    const verified=await session.store.inspectReceipt(requestId);
    if(verified.recorded||verified.external)return stage(verified);
    if(verified.digest!==candidate.digest)throw Error('操作预览已失效，请重新预览',{cause:error});
    throw error;
  }
}
// An unchanged edit reserves a request ID in this session without writing
// a history generation. Only the original generic action can replay it.
function unchangedReceipt(session,requestId,digest){
  const prior=session.unchanged.get(requestId);
  if(prior&&prior.digest!==digest)throw Error('history request ID was reused with different content');
  return prior;
}
function assertUnrecorded(stored){
  if(stored.recorded)
    throw Error(stored.untrusted?'历史请求结果未知，未重复执行':'history request ID was reused with different content');
}
function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(key=>`${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}
function requireAction(action) {
  if (!action || !['edit','undo','redo'].includes(action.kind)) throw Error('不支持的项目操作');
  if(action.kind==='edit')for(const operation of action.operations??[])if(operation?.type==='view.edit'){
    for(const edit of operation.operations??[]){
      if(['node-displays.position','node-display.move','node-displays.move'].includes(edit?.type))throw Error('请使用节点移动预览及确认入口');
      if(edit?.type==='layer.visibility.set'||edit?.type==='view.setting'&&edit.key==='authoredDisplay')throw Error('请使用图层操作预览及确认入口');
    }
  }
}
function clearCancelledPinFocus(session,clientId,action){
  if(action.kind!=='edit'||!action.cancelGroup||!session.pinBaselines)return;
  for(const key of session.pinBaselines.keys()){
    const [owner,group]=JSON.parse(key);
    if(owner===clientId&&group===action.groupId)session.pinBaselines.delete(key);
  }
}
// An author can abandon a preview without advancing the revision. Keep the
// latest of each workflow per client, including its separate initial-layer seed.
function resolveParticipantReview(current,preview,resolutions){
  const keys=preview.choiceKeys;
  if(!keys||!resolutions||typeof resolutions!=='object'||Array.isArray(resolutions)||
     Object.keys(resolutions).length!==keys.length||
     keys.some(key=>!Object.hasOwn(resolutions,key)||typeof resolutions[key]!=='string'||!resolutions[key]))
    throw Error('请为每一处受影响的分支选择显示位置或暂不显示。');
  // The original draft is fixed by the ticket. Resolve only the choices
  // exposed by its impact review, against that same authoritative workspace.
  const plan=planRelationParticipantEdit(current.workspace,preview.intent.draft,resolutions);
  if(!plan.ready)throw Error('请先处理预览中的问题');
  return {kind:'edit',operations:plan.operations};
}

export class ProjectHistoryAdvanced extends Error {
  constructor({workspaceId,requestId,expectedRevision},revision){
    super('history request workspace or revision is invalid');
    this.proof={projectId:workspaceId,requestId,expectedRevision,revision};
  }
}

export class ProjectOutcomeUnknown extends Error {
  constructor() { super('操作结果尚未确认，请恢复连接后核对原请求'); this.name='ProjectOutcomeUnknown'; }
}

/** The store owns the document and history; a client owns only its focus groups. */
export class LocalProjectAuthority {
  #root;
  #sessions = new Map();

  constructor(root) { this.#root = resolve(root); }

  async create(name) { return this.#open(await createEmptyProject(name),{kind:'new'}); }

  async importWorkspace(bytes,sourceName){
    if(typeof sourceName!=='string'||!sourceName.trim()||/[\\/\x00-\x1f]/.test(sourceName))throw Error('导入文件名称无效');
    const input=Uint8Array.from(bytes),name=sourceName.replace(/(?:\.atlas)?\.(json|zip)$/i,'').trim()||'导入的工作区';
    let schema;
    if(input[0]!==0x50||input[1]!==0x4b){
      const parsed=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(input));
      if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed)&&parsed.format===undefined&&Array.isArray(parsed.recordTypes)&&Array.isArray(parsed.relationTypes))schema=parsed;
    }
    if(!schema)return this.open(await convertWorkspaceToCurrentProject(input,{name,sourceName}));
    const empty=await decodeProject(await createEmptyProject(name)),workspace={...empty.workspace,schema};
    const updated=await replaceProjectWorkspace(empty,encoder.encode(JSON.stringify(workspace)));
    updated.manifest.resources.push({kind:'original',path:'original/input',sourceName,size:input.length,sha256:hash(input)});
    updated.resources.set('original/input',input);
    return this.open(await encodeProject(updated));
  }

  async open(bytes,fileName) {return this.#open(bytes,{kind:'file'},fileName);}

  async #open(bytes,source,fileName) {
    const input = Uint8Array.from(bytes);
    const project = await decodeSessionProject(input);
    if (project.workspace.formatVersion !== '0.5.3') throw Error('需要当前格式的项目');
    const sessionId = randomUUID();
    const directory = join(this.#root, sessionId);
    await mkdir(this.#root, {recursive:true});
    await mkdir(directory);
    await writeFile(join(directory, 'source.mlproj'), input, {flag:'wx'});
    const metadata = {version:2, projectId:project.manifest.projectId, sha256:hash(input),createdAt:new Date().toISOString(),source};
    // Older exports may have a placeholder title even though the author
    // named the file. Use its basename in this session, keeping source bytes intact.
    if(source.kind==='file'&&project.manifest.name==='未命名项目'&&!project.unverifiedResources.length&&
      typeof fileName==='string'&&!/[\/\\\x00-\x1f]/.test(fileName)){
      const label=fileName.replace(/\.mlproj$/i,'').trim();
      if(label&&label.length<=180&&!/^未命名项目(?:-副本)?$/.test(label)){
        metadata.name=label;
        project.manifest.name=label;
      }
    }
    await writeFile(join(directory, 'session.json'), JSON.stringify(metadata), {flag:'wx'});
    const store = createNodeWorkspaceHistoryStore(join(directory, 'history'),{compactHistory:true});
    const api = createWorkspaceHistoryApi(store);
    await api.startWorkspaceSession(metadata.projectId, project.workspace);
    this.#sessions.set(sessionId, editingSession(bindProject(directory,project,metadata,metadata.sha256,store)));
    return this.connect(sessionId);
  }

  async #loadProject(sessionId) {
    const {directory,project,sessionInfo,metadata}=await readSessionSource(this.#root,sessionId);
    const store = createNodeWorkspaceHistoryStore(join(directory, 'history'),{compactHistory:true});
    return bindProject(directory,project,sessionInfo,metadata.sha256,store);
  }

  async connect(sessionId) {
    const binding=this.#sessions.get(sessionId)??await this.#loadProject(sessionId);
    // Concurrent resumes must share one queue and client registry.
    const session=this.#sessions.get(sessionId)??editingSession(binding);
    this.#sessions.set(sessionId,session);
    const clientId = randomUUID();
    // A connection starts as an identity only. The client gets its own
    // history API, and thus its own focus owner, when an action requires it.
    session.clients.set(clientId, undefined);
    try{return {sessionId,clientId,...await this.snapshot(sessionId, clientId)};}
    catch(error){
      this.#releaseClient(sessionId,session,clientId);
      throw error;
    }
  }

  #releaseClient(sessionId,session,clientId){
    session.clients.delete(clientId);
    session.closing.delete(clientId);
    session.cuts.delete(clientId);
    for(const [id,item] of session.previews)if(item.clientId===clientId)session.previews.delete(id);
    for(const entries of [session.pinBaselines,session.fieldGroups]){
      if(entries)for(const key of entries.keys())if(JSON.parse(key)[0]===clientId)entries.delete(key);
    }
    if(!session.clients.size&&this.#sessions.get(sessionId)===session){
      this.#sessions.delete(sessionId);
      session.store.release();
    }
  }

  async disconnect(sessionId,clientId){
    const {session}=await this.#client(sessionId,clientId);
    session.closing.add(clientId);
    // Let pending edits and the publication barrier finish before evicting
    // the last working copy. A concurrent connection owns its own focus.
    return this.#enqueue(session,()=>{
      this.#releaseClient(sessionId,session,clientId);
      return {disconnected:true};
    });
  }

  async list(catalog){
    let ids;try{ids=await projectSessionIds(this.#root);}catch(error){if(error?.code==='ENOENT')return [];throw error;}
    const known=new Map(),pending=[];
    for(const id of ids){
      try{
        const session=this.#sessions.get(id);
        // Only an exact hit on the live generation belongs on the edit
        // thread. Another process may have advanced it since connection.
        const current=await session?.store.cachedSummary();
        if(current)known.set(id,sessionListing(id,session,current));
        else pending.push(id);
      }catch{known.set(id,listingFailure(id));}
    }
    if(pending.length){
      const entries=catalog?await catalog.read(pending):await coldProjectListings(this.#root,pending);
      for(const {item} of entries)known.set(item.sessionId,item);
    }
    return ids.map(id=>known.get(id));
  }

  async #client(sessionId, clientId) {
    const session = this.#sessions.get(sessionId);
    if (!session) throw Error('项目会话不存在');
    if (!session.clients.has(clientId)||session.closing.has(clientId)) throw Error('项目客户端不存在，请重新连接');
    return {session, get api(){
      let api=session.clients.get(clientId);
      if(!api){
        api=createWorkspaceHistoryApi({...session.store,
          compareAndSwap:async input=>{
            const result=await session.store.compareAndSwap(session.external ? {...input, external:session.external} : input);
            if(result.status==='committed')session.currentRevision=Math.max(session.currentRevision,result.committedRevision);
            return result;
          }});
        session.clients.set(clientId,api);
      }
      return api;
    }};
  }

  async #readClient(sessionId,clientId){
    const {session}=await this.#client(sessionId,clientId);
    // No action is prepared or committed with this shared reader, so it can
    // never own an edit group. Client-specific APIs still own action previews.
    return {session,api:session.reader??=createWorkspaceHistoryApi(session.store)};
  }

  async renameProject(sessionId,clientId,{name,expectedName}) {
    const {session}=await this.#client(sessionId,clientId);
    return this.#enqueue(session,async()=>{
      if(session.readOnly)throw Error('只读项目无法修改名称');
      if(typeof name!=='string'||!name.trim()||name.trim().length>180)throw Error('请输入不超过 180 字的项目名称');
      const result=await updateSessionName(session.directory,{expectedName,name:name.trim()});
      session.manifest.name=result.name;session.metadata.named=result.named;
      if(!result.updated)throw Error('项目名称已变化，请刷新后重试');
      return {name:result.name};
    });
  }

  async snapshot(sessionId, clientId) {
    const {session, api} = await this.#readClient(sessionId, clientId);
    const current = await api.loadWorkspaceSession(session.manifest.projectId);
    return this.#snapshotOf(session,current);
  }

  #snapshotOf(session,current){
    if(current.workspace.id!==session.documentId)throw Error('项目身份不一致');
    session.currentRevision=Math.max(session.currentRevision,current.revision);
    const opening=session.manifest.defaultViewId&&projectOpeningView(session,current.workspace);
    return {projectId:current.workspaceId,name:session.manifest.name, revision:current.revision, workspace:clone(current.workspace),
      ...(opening?{defaultViewId:opening}:{}),
      // Provenance survives reconnects. Browser file handles never do.
      ...(session.metadata.source?.kind==='file'?{openedFromFile:true}:{}),
      canUndo:current.canUndo, canRedo:current.canRedo, readOnly:session.readOnly,capabilities:serviceCapabilities()};
  }

  async layerTargets(sessionId,clientId,viewId){
    const {revision,readOnly,workspace}=await this.snapshot(sessionId,clientId);
    const views=workspaceStartingViews(workspace.views);
    const nameView=viewId===undefined?views[0]:views.find(view=>view.id===viewId);
    if(!nameView)throw Error('视图已不存在');
    const presentation=resolvePresentation(workspace.schema,nameView);
    const relationTypeLabels=new Map(workspace.schema.relationTypes.map(type=>[type.id,type.label]));
    return {revision,readOnly,
      records:workspace.records.map(record=>{
        const {id,typeId,fields}=record;
        const label=resolveRecordLabel(record,presentation);
        const title=typeof fields.title==='string'?fields.title.trim():'';
        return {id,typeId,name:label&&label!==id?label:title||'未命名记录'};
      }),
      relations:workspace.relations.map(({id,typeId,fields,roles})=>{
        const name=typeof fields.alias==='string'?fields.alias:relationTypeLabels.get(typeId)??'未命名关系';
        const storedName=typeof fields.name==='string'&&fields.name!==name?fields.name:undefined;
        return {id,typeId,name,roles,...(storedName!==undefined?{storedName}:{})};
      }),
      views:views.map(view=>{
        const inspected=inspectAuthoredDisplay(view);
        const viewIdentity={id:view.id,label:view.label,layerStatus:inspected.status};
        if(inspected.status!=='authored')return viewIdentity;
        const {config}=inspected;
        return {...viewIdentity,
          layers:config.layers.map(layer=>({id:layer.id,name:layer.name,visible:layer.visible,layoutMode:authoredLayerModeOf(config,layer.id)})),
          nodeDisplays:config.nodeDisplays.map(({id,entityId,layerId})=>({id,recordId:entityId,layerId})),
          relationDisplays:config.relationDisplays.map(({id,relationId,layerId})=>({id,relationId,layerId})),
          transitions:(config.transitions??[]).map(({id,upperNodeDisplayId,lowerNodeDisplayId})=>({id,upperNodeDisplayId,lowerNodeDisplayId})),
        };
      }),
    };
  }

  async revision(sessionId,clientId){
    const {session}=await this.#client(sessionId,clientId);
    const preview=session.previews.get(session.reviewId);
    return {revision:session.currentRevision,...(preview&&preview.revision===session.currentRevision?{reviewId:session.reviewId}:{})};
  }

  async listCheckpoints(sessionId,clientId){
    const {session}=await this.#client(sessionId,clientId);
    return this.#enqueue(session,()=>createProjectCheckpoints(session).list());
  }
  async createCheckpoint(sessionId,clientId,input){
    const {session}=await this.#client(sessionId,clientId);
    return this.#enqueue(session,()=>{
      unchangedReceipt(session,input.requestId);
      return createProjectCheckpoints(session).create(input);
    });
  }
  async previewCheckpoint(sessionId,clientId,input){
    const {session}=await this.#client(sessionId,clientId);
    return this.#enqueue(session,()=>createProjectCheckpoints(session).preview(input));
  }
  async exportCheckpoint(sessionId,clientId,input){
    const {session}=await this.#client(sessionId,clientId);
    return this.#enqueue(session,()=>createProjectCheckpoints(session).export(input));
  }
  async restoreCheckpoint(sessionId,clientId,input){
    const {session}=await this.#client(sessionId,clientId);
    return this.#enqueue(session,async()=>{
      const {bytes,snapshot}=await createProjectCheckpoints(session).exportWithInfo(input);
      return this.#open(bytes,{kind:'checkpoint',parentSessionId:sessionId,checkpointId:snapshot.id,sourceRevision:snapshot.revision});
    });
  }

  async #enqueue(session, work) {
    const next = session.queue.then(async()=>{
      const result=await work();
      // The first authored root supplies a useful default only for a new,
      // never explicitly named project. Failure cannot roll back an edit.
      if(session.metadata.source?.kind==='new'&&!session.metadata.named&&session.manifest.name==='未命名项目'&&result?.status==='committed'){
        try{
        const workspace=result.workspace??(result.workspaceDelta?(await (session.reader??=createWorkspaceHistoryApi(session.store)).loadWorkspaceSession(session.manifest.projectId)).workspace:undefined);
        const display=workspace?.views?.flatMap(view=>view.authoredDisplay?.nodeDisplays??[]).find(item=>!item.mailuoParentDisplayId);
        const name=workspace?.records?.find(record=>record.id===display?.entityId)?.fields?.name;
        if(typeof name==='string'&&name.trim()&&name.trim().length<=180){
            const renamed=await updateSessionName(session.directory,{name:name.trim(),automatic:true});
            session.manifest.name=renamed.name;session.metadata.named=renamed.named;
            if('name' in result)result.name=session.manifest.name;
        }
        }catch{/* The workspace edit remains committed; a later edit can retry. */}
      }
      return result;
    });
    // Keep a completion barrier, never the last response (possibly a full export).
    session.queue = next.then(() => {}, () => {});
    return next;
  }

  async relationContext(sessionId,clientId,query){
    const {revision,readOnly,workspace}=await this.snapshot(sessionId,clientId);
    return {revision,readOnly,...relationContext(workspace,query)};
  }

  async previewChangeSet(sessionId,clientId,input){
    const {expectedRevision,requestId,operations,reviewTitle}=clone(input);
    const review=reviewTitle!==undefined;
    if(review&&(typeof reviewTitle!=='string'||!reviewTitle.trim()||reviewTitle.length>100))throw Error('审阅标题无效');
    requireJsonValue(operations,'change set');
    const {session,api}=await this.#client(sessionId,clientId);
    return this.#enqueue(session,async()=>{
      if(session.readOnly)throw Error('项目包含尚未验证的资源，当前为只读');
      const current=await api.loadWorkspaceSession(session.manifest.projectId);
      if(current.revision!==expectedRevision)throw Error('工作区已变化，请重新预览');
      if(review&&session.previews.get(session.reviewId)?.revision===expectedRevision)
        throw Error('项目已有待审提案，请先在编辑器中处理。');
      const action=planChangeSet(current.workspace,operations);
      requireAction(action);
      const changes=changeSummary(await preparePreview(api,current,requestId,action));
      const previewId=randomUUID();
      // The token identifies one private action. Confirmation never takes a
      // second editable payload, even after reconnecting to replay a receipt.
      registerPreview(session,previewId,{kind:review?'change-review':'change-set',clientId,revision:expectedRevision,
        requestId,intent:{previewId},action,canCommit:true,
        ...(review?{review:{title:reviewTitle.trim(),changes:reviewChanges(current.workspace,changes)}}:{})});
      if(review)session.reviewId=previewId;
      return {revision:expectedRevision,previewId,changes:clone(changes),...(review?{status:'awaiting-review'}:{})};
    });
  }

  async #review(sessionId,clientId,{previewId},decline){
    const {session}=await this.#client(sessionId,clientId);
    return this.#enqueue(session,()=>{
      const pending=session.previews.get(previewId);
      if(previewId!==session.reviewId||pending?.kind!=='change-review'||pending.clientId===clientId||
          pending.revision!==session.currentRevision)throw Error('提案已失效，请重新预览。');
      if(decline){session.previews.delete(previewId);return {status:'declined'};}
      return {...clone(pending.review),previewId,expectedRevision:pending.revision,requestId:pending.requestId};
    });
  }
  inspectChangeReview(sessionId,clientId,input){return this.#review(sessionId,clientId,input,false);}
  declineChangeReview(sessionId,clientId,input){return this.#review(sessionId,clientId,input,true);}
  commitChangeReview(sessionId,clientId,input,replyFormat){
    if(Object.keys(input).some(key=>!['expectedRevision','requestId','previewId'].includes(key))||typeof input.previewId!=='string')
      throw Error('只能确认已审阅的提案。');
    return this.#commitPlanned(sessionId,clientId,{...input,intent:{previewId:input.previewId}},'change-review',replyFormat);
  }

  async commitChangeSet(sessionId,clientId,input,replyFormat){
    if(Object.keys(input).some(key=>!['expectedRevision','requestId','previewId'].includes(key))||typeof input.previewId!=='string')
      throw Error('确认操作只接受修订、请求 ID 和预览 ID。');
    const {workspace,workspaceDelta,...result}=await this.#commitPlanned(sessionId,clientId,
      {...input,intent:{previewId:input.previewId}},'change-set',replyFormat);
    return result;
  }

  async preview(sessionId, clientId, input) {
    const {session, api} = await this.#client(sessionId, clientId);
    return this.#enqueue(session, async () => {
      requireAction(input.action);
      const current = await api.loadWorkspaceSession(session.manifest.projectId);
      if (current.revision !== input.expectedRevision) throw Error('工作区已变化，请重新预览');
      const request = {workspaceId:current.workspaceId, expectedRevision:input.expectedRevision,
        requestId:input.requestId, action:clone(input.action)};
      const prepared = await api.prepareHistoryAction(current, request);
      return {revision:current.revision, changes:clone(prepared.changes)};
    });
  }

  async #unchangedReply(session,api,current,requestId,digest,evaluatedRevision=current.revision){
    // No compareAndSwap follows a no-op. Check the same durable request
    // namespace (including checkpoints) before accepting or replaying it.
    const stored=await session.store.inspectReceipt(requestId);
    assertUnrecorded(stored);
    if(stored.digest!==await digestWorkspaceSession(api,current))
      throw Error('history preview is stale: revision or baseline changed');
    const snapshot=this.#snapshotOf(session,current);
    session.unchanged.set(requestId,{digest,revision:evaluatedRevision});
    return {status:'unchanged',evaluatedRevision,...snapshot};
  }

  async commit(sessionId, clientId, input,replyFormat) {
    // Capture before the client lookup or the per-project queue can yield.
    const command=clone({expectedRevision:input.expectedRevision,requestId:input.requestId,action:input.action});
    const {session, api} = await this.#client(sessionId, clientId);
    return this.#enqueue(session, async () => {
      requireAction(command.action);
      if (session.readOnly) throw Error('项目包含尚未验证的资源，当前为只读');
      const request={workspaceId:session.manifest.projectId,...command};
      // prepareHistoryAction validates and digests every ordinary request.
      // Only no-ops and a lost reply require an independent digest here.
      const unchanged=session.unchanged.has(request.requestId)?
        unchangedReceipt(session,request.requestId,await digestHistoryRequest(request)):undefined;
      const {current,prepared}=await prepareCommit(session,request,async hint=>{
        const current=await api.loadWorkspaceSession(request.workspaceId,hint);
        if(unchanged)return {current};
        let prepared;
        try{prepared=await api.prepareHistoryAction(current,request);}
        catch(error){
          if(error instanceof Error&&error.message==='history action made no change'&&current.revision===request.expectedRevision)
            return {current};
          // Only a durable generation past the requested revision can prove
          // that this absent request did not win. Never infer this from a
          // generic rejection, imported receipt or another operation's ID.
          if(Number.isSafeInteger(request.expectedRevision)&&request.expectedRevision>=0&&
            request.expectedRevision<current.revision&&typeof request.requestId==='string'&&request.requestId.trim()){
            const proof=await session.store.inspectReceipt(request.requestId);
            if(proof.workspaceId===request.workspaceId&&proof.revision>=current.revision&&
              !proof.recorded&&!proof.external&&!proof.untrusted)
              throw new ProjectHistoryAdvanced(request,proof.revision);
          }
          throw error;
        }
        // The upsert engine advances revisions even for identical values.
        // Stage the complete request before checking that special case.
        const action=request.action;
        const op=action.kind==='edit'&&!action.cancelGroup&&action.operations?.length===1?action.operations[0]:undefined;
        if(request.expectedRevision===current.revision&&op?.type==='record.upsert'&&op.value&&typeof op.value.id==='string'){
          const existing=current.workspace.records?.find(record=>record.id===op.value.id);
          if(existing&&sameValue(existing,op.value))return {current};
        }
        return {current,prepared};
      });
      if(!prepared)return this.#unchangedReply(session,api,current,request.requestId,
        unchanged?.digest??await digestHistoryRequest(request),unchanged?.revision);
      let result;
      try { result = await api.commitHistoryAction(current, prepared); }
      catch (error) {
        if(error instanceof HistoryReadBeforePublishError)throw error.cause;
        let proof;
        try { proof = await session.store.inspect(); } catch { throw new ProjectOutcomeUnknown(); }
        const receipt = proof.inspection.receipts.find(item=>item.requestId===request.requestId);
        if (!receipt) throw error;
        if (proof.inspection.untrustedRequestIds.includes(request.requestId)) throw new ProjectOutcomeUnknown();
        if (receipt.requestDigest !== await digestHistoryRequest(request)) throw Error('history request ID was reused with different content');
        try {
          clearCancelledPinFocus(session,clientId,request.action);if(receipt.committedRevision===proof.inspection.revision)session.fieldGroups?.clear();
          session.previews.clear();return {status:'committed',receipt:{requestId:request.requestId,committedRevision:receipt.committedRevision,replayed:true},
            ...await this.snapshot(sessionId, clientId)};
        } catch { throw new ProjectOutcomeUnknown(); }
      }
      clearCancelledPinFocus(session,clientId,request.action);if(!result.receipt.replayed)session.fieldGroups?.clear();
      session.previews.clear();return {status:'committed', receipt:result.receipt,projectId:result.session.workspaceId,name:session.manifest.name,
        revision:result.session.revision, ...authorityReply(current,result,replyFormat),...continuingGroup(api,result,request.action),
        canUndo:result.session.canUndo, canRedo:result.session.canRedo, readOnly:false,capabilities:serviceCapabilities()};
    });
  }

  // Queries share a reader. Plans own client-specific edit groups. Operations
  // requiring a writable project reject immediately, before loading a baseline.
  async #preview(sessionId,clientId,input,plan,stale,access='edit') {
    const {session,api}=await (access==='query'?this.#readClient(sessionId,clientId):this.#client(sessionId,clientId));
    return this.#enqueue(session, async()=>{
      if(access==='edit'&&session.readOnly)throw Error('项目包含尚未验证的资源，当前为只读');
      const current=await api.loadWorkspaceSession(session.manifest.projectId);
      if(current.revision!==input.expectedRevision)throw Error(stale);
      return plan({session,api,clientId,current},input);
    });
  }

  async previewCopy(sessionId, clientId, input) {
    return this.#preview(sessionId,clientId,input,previewCopy,'工作区已变化，请重新预览');
  }

  async previewDeletion(sessionId, clientId, input) {
    return this.#preview(sessionId,clientId,input,previewDeletion,'工作区已变化，请重新预览');
  }

  async previewParticipants(sessionId,clientId,input){
    input={requestId:input.requestId,expectedRevision:input.expectedRevision,intent:clone(input.intent)};
    return this.#preview(sessionId,clientId,input,previewParticipants,'工作区已变化，请重新预览');
  }

  async previewContext(sessionId,clientId,input){
    return this.#preview(sessionId,clientId,input,previewContext,'工作区已变化，请重新预览');
  }

  async previewLiveStyle(sessionId,clientId,input){
    return this.#preview(sessionId,clientId,input,previewLiveStyle,'工作区已变化，请重新预览');
  }

  async previewInstanceImport(sessionId,clientId,input){
    return this.#preview(sessionId,clientId,input,previewInstanceImport,'工作区已变化，请重新预览');
  }

  async previewFieldIntent(sessionId,clientId,input){
    return this.#preview(sessionId,clientId,input,previewFieldIntent,'工作区已变化，请重新操作。');
  }

  async previewSourceAuthoring(sessionId,clientId,input){
    return this.#preview(sessionId,clientId,input,previewSourceAuthoring,'工作区已变化，请重新操作。');
  }

  async previewPositionOffset(sessionId,clientId,input){
    return this.#preview(sessionId,clientId,input,previewPositionOffset,'工作区已变化，请重新移动。', 'plan');
  }

  async previewDisplayMove(sessionId,clientId,input){
    return this.#preview(sessionId,clientId,input,previewDisplayMove,'工作区已变化，请重新预览移动', 'plan');
  }

  async previewRelationCreation(sessionId,clientId,input){
    return this.#preview(sessionId,clientId,input,previewRelationCreation,'工作区已变化，请重新操作。', 'plan');
  }

  async relationCandidates(sessionId,clientId,input){
    return this.#preview(sessionId,clientId,input,relationCandidates,'工作区已变化，请重新选择。', 'query');
  }

  async previewRecordCreation(sessionId,clientId,input){
    return this.#preview(sessionId,clientId,input,previewRecordCreation,'工作区已变化，请重新操作。', 'plan');
  }

  async schemaImpact(sessionId,clientId,input){
    return this.#preview(sessionId,clientId,input,schemaImpact,'工作区已变化，请重新检查影响。', 'query');
  }

  async previewSchemaMigration(sessionId,clientId,input){
    return this.#preview(sessionId,clientId,input,previewSchemaMigration,'工作区已变化，请重新检查影响。', 'plan');
  }

  async previewInitialLayer(sessionId,clientId,input){
    return this.#preview(sessionId,clientId,input,previewInitialLayer,'工作区已变化，请重新打开图层编辑。', 'query');
  }

  async previewLayerAction(sessionId,clientId,input){
    return this.#preview(sessionId,clientId,input,previewLayerAction,'工作区已变化，请重新操作。', 'plan');
  }

  async previewViewAction(sessionId,clientId,input){
    return this.#preview(sessionId,clientId,input,previewViewAction,'工作区已变化，请重新预览。', 'plan');
  }

  async previewCanvasNode(sessionId,clientId,input){
    return this.#preview(sessionId,clientId,input,previewCanvasNode,'画布已变化，请重新选择位置。');
  }

  async previewCanvasLink(sessionId,clientId,input){
    return this.#preview(sessionId,clientId,input,previewCanvasLink,'工作区已变化，请重新选择两端');
  }

  async previewRelationReference(sessionId,clientId,input){
    return this.#preview(sessionId,clientId,input,previewRelationReference,'工作区已变化，请重新选择关系');
  }

  async previewFusion(sessionId,clientId,input){
    return this.#preview(sessionId,clientId,input,previewFusion,'工作区已变化，请重新比较');
  }

  // Keep the same external digest as an explicit visibility preview + commit.
  // A lost response must replay before inspecting a possibly newer revision.
  async commitLayerVisibility(sessionId,clientId,input,replyFormat){
    return this.#commitPlanned(sessionId,clientId,captureVisibility(input),'layer-action',replyFormat,'visibility');
  }

  async #stagePlanned(session,api,clientId,input,kind,mode,stored){
    assertUnrecorded(stored);
    unchangedReceipt(session,input.requestId);
    let preview,captured;
    if(mode==='preview'){
      preview=session.previews.get(input.previewId);
      const matches=kind==='copy'?sameValue(preview?.request,input.request):sameValue(preview?.intent,input.intent);
      captured=preparedPreview(preview?.action);
      // A proposal is handed to another client; a private preview stays with its creator.
      const authorized=kind==='change-review'?session.reviewId===input.previewId&&preview?.clientId!==clientId:preview?.clientId===clientId;
      if(!preview||preview.kind!==kind||!authorized||preview.revision!==input.expectedRevision||preview.requestId!==input.requestId||
        !matches||captured&&captured.digest!==stored.digest||kind==='cut'&&session.cuts.get(clientId)!==preview.controller)
        throw Error('操作预览已失效，请重新预览');
      if(!preview.canCommit&&!(kind==='participants'&&preview.choiceKeys&&input.resolutions!==undefined))
        throw Error('请先处理预览中的问题');
      if(confirmationKinds.has(kind)&&preview.requiresConfirmation?.length&&input.confirmManualLayout!==true)
        throw Error(kind==='layer-action'?'启用自动排布会删除作者坐标，请先确认。':'移动节点后，本图层将转为手动排布。请先确认。');
    }
    if(stored.revision!==input.expectedRevision)throw Error('操作预览已失效，请重新预览');
    // A reviewer has its own history API. Reuse only sessions owned by that API.
    const cached=captured?.live.deref(),live=cached?.api===api?cached:undefined;
    const current=live?.current??await api.loadWorkspaceSession(session.manifest.projectId,stored);
    if(!live&&(current.revision!==input.expectedRevision||await digestWorkspaceSession(api,current)!==stored.digest))
      throw Error('操作预览已失效，请重新预览');
    let history;
    if(kind!=='cut'){
      let action=preview?.action;
      if(workspaceBoundModes.has(mode)&&workspaceDigest(current.workspace)!==input.expectedWorkspaceSha256)
        throw Error('操作预览已失效，请重新预览');
      if(kind==='participants'&&input.resolutions!==undefined){
        action=resolveParticipantReview(current,preview,input.resolutions);
      }else if(mode==='visibility'||mode==='direct-layer-edit'){
        const plan=await planLayerAction(session.previews.get(input.intent?.initialPreviewId),clientId,current,input.intent);
        if(plan.requiresConfirmation.length)throw Error('请先确认图层操作。');
        action=plan.historyAction;
      }else if(mode==='direct-field'){
        const plan=planFieldAction(clientId,current,input,group=>activeEditBaselineForSession(api,current,group,current.revision),session.fieldGroups);
        preview={...plan,canCommit:true};
        action=plan.action;
      }else if(mode==='direct-source-creation'){
        const plan=planSourceSave(current.workspace,input.intent.value,`source:${input.requestId}`);
        action={kind:'edit',operations:plan.operations};
      }else if(mode==='direct-record-creation'){
        const plan=planRecordCreationAction(current,input.intent,kind=>kind==='type'?`record.default.${input.requestId}`:`${kind}:${input.requestId}`);
        const expected={record:plan.record,...(plan.layerId?{layerId:plan.layerId,displayId:plan.displayId}:{})};
        if(!sameValue(expected,input.expected))throw Error('节点创建结果已变化，请重新操作。');
        preview={...plan,canCommit:true};action=plan.action;
      }else if(mode==='direct-canvas-node'){
        const plan=await planCanvasNodeAction(current,input.intent,canvasNodeRequestIds(input.requestId));
        preview={...plan,canCommit:true};action=plan.action;
      }else if(mode==='direct-canvas-link'){
        const decoded=projectSession(current),view=decoded.views.find(item=>item.id===input.intent.viewId);
        if(!view)throw Error('当前视图已不存在');
        const planned=planDirectCanvasLink(decoded,view,input.intent,current.workspace.mailuoEditorPreferences,input.requestId);
        if(!planned)throw Error('关系需要选择或补全，请重新选择两端');
        action=canvasLinkAction(view,planned);
      }else if(mode==='direct-position-offset'){
        const plan=await planPositionOffset(group=>activeEditBaselineForSession(api,current,group,current.revision),current,input.intent);
        if(!plan.directSafe||plan.unchanged||plan.requiresConfirmation.length)throw Error('移动需要预览或确认，请重新操作。');
        preview={...plan,canCommit:true};action=plan.action;
      }
      history=live?.prepared;
      if(!history||history.workspaceId!==current.workspaceId||history.baseRevision!==current.revision||
        history.requestId!==input.requestId||!sameValue(history.action,action))
        history=await api.prepareHistoryAction(current,{workspaceId:current.workspaceId,expectedRevision:current.revision,requestId:input.requestId,action});
    }
    return {current,history,preview};
  }

  async #commitPlanned(sessionId,clientId,input,kind,replyFormat,mode='preview'){
    // Direct entry points already own a validated, detached input. Capture
    // a preview once so the plan, receipt and any retry see the same values.
    if(mode==='preview')input={requestId:input.requestId,expectedRevision:input.expectedRevision,
      previewId:input.previewId,confirmManualLayout:input.confirmManualLayout===true,
      ...(kind==='participants'&&input.resolutions!==undefined?{resolutions:clone(input.resolutions)}:{}),
      ...(kind==='copy'?{request:clone(input.request)}:{intent:clone(input.intent)})};
    const {session,api}=await this.#client(sessionId,clientId);
    return this.#enqueue(session,async()=>{
      if(session.readOnly)throw Error('项目包含尚未验证的资源，当前为只读');
      const receiptKind=plannedReceiptKinds[kind];if(!receiptKind)throw Error('不支持的计划操作');
      const externalAction=kind==='copy'?{kind:receiptKind,request:input.request}:
        {kind:receiptKind,intent:input.intent,...(workspaceBoundModes.has(mode)?{direct:true,expectedWorkspaceSha256:input.expectedWorkspaceSha256}:{}),
          ...(kind==='participants'&&input.resolutions!==undefined?{resolutions:input.resolutions}:{}),
          ...(mode==='direct-record-creation'?{expected:input.expected}:{}),
          ...(confirmationKinds.has(kind)?{confirmManualLayout:input.confirmManualLayout===true}:{})};
      const externalRequest={workspaceId:session.manifest.projectId,expectedRevision:input.expectedRevision,requestId:input.requestId,action:externalAction};
      requireJsonValue(externalRequest,'planned request');
      if(!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<0||typeof input.requestId!=='string'||!input.requestId.trim())throw Error('请求身份或修订无效');
      const digest=hash(canonical(externalRequest));
      const {stored,current,history,preview}=await prepareCommit(session,externalRequest,async hint=>{
        const stored=hint??await session.store.inspectReceipt(input.requestId);
        if(stored.workspaceId!==session.manifest.projectId||stored.documentId!==session.documentId)throw Error('项目身份不一致');
        if(stored.external)return {stored};
        const plan=await this.#stagePlanned(session,api,clientId,input,kind,mode,stored);
        return {...plan,stored};
      });
      const prior=stored.external;
      if(prior){
        if(prior.digest!==digest)throw Error('history request ID was reused with different content');
        const priorPlan=session.previews.get(input.previewId),current=await this.snapshot(sessionId,clientId);
        if(kind==='field-intent'&&prior.committedRevision===current.revision){
          const group=priorPlan?.fieldGroup??(mode==='direct-field'?fieldFocus(clientId,input.intent):undefined);
          if(group){session.fieldGroups??=new Map();session.fieldGroups.set(group.key,group.targets);}
        }
        if(kind==='context'&&priorPlan?.pinKey&&prior.committedRevision===current.revision)
          session.pinBaselines.set(priorPlan.pinKey,inspectLiveContextPin(current.workspace,priorPlan.intent.context.pin));
        return {status:'committed',receipt:{requestId:input.requestId,committedRevision:prior.committedRevision,replayed:true},...current};
      }
      session.external={requestId:input.requestId,digest};let result;
      try{
        result=kind==='cut'?await preview.controller.commit({sessionKey:sessionId,session:current,preview:preview.preview,targetViewId:preview.intent.targetViewId}):
          await api.commitHistoryAction(current,history,stored);
      }catch(error){
        if(error instanceof HistoryReadBeforePublishError)throw error.cause;
        let proof;try{proof=await session.store.inspect();}catch{throw new ProjectOutcomeUnknown();}
        const committed=(proof.record.externalReceipts??[]).find(item=>item.requestId===input.requestId);
        if(!committed){
          if(error instanceof HistoryBaselineChanged)throw Error('操作预览已失效，请重新预览',{cause:error});
          throw error;
        }
        if(committed.digest!==digest)throw Error('history request ID was reused with different content');
        try{const snapshot=await this.snapshot(sessionId,clientId);
          session.fieldGroups?.clear();
          if(kind==='field-intent'&&preview.fieldGroup&&committed.committedRevision===snapshot.revision){session.fieldGroups??=new Map();session.fieldGroups.set(preview.fieldGroup.key,preview.fieldGroup.targets);}
          if(kind==='context'&&preview.pinKey&&committed.committedRevision===snapshot.revision)session.pinBaselines.set(preview.pinKey,inspectLiveContextPin(snapshot.workspace,preview.intent.context.pin));
          session.previews.clear();if(kind==='cut')session.cuts.delete(clientId);
          return {status:'committed',receipt:{requestId:input.requestId,committedRevision:committed.committedRevision,replayed:true},...snapshot};}
        catch{throw new ProjectOutcomeUnknown();}
      }finally{session.external=undefined;}
      if(kind==='context'&&preview.pinKey)session.pinBaselines.set(preview.pinKey,inspectLiveContextPin(result.session.workspace,preview.intent.context.pin));
      session.fieldGroups?.clear();
      if(kind==='field-intent'&&preview.fieldGroup){session.fieldGroups??=new Map();session.fieldGroups.set(preview.fieldGroup.key,preview.fieldGroup.targets);}
      session.previews.clear();if(kind==='cut')session.cuts.delete(clientId);
      return {status:'committed',receipt:result.receipt,projectId:result.session.workspaceId,name:session.manifest.name,revision:result.session.revision,
        ...authorityReply(current,result,replyFormat),...continuingGroup(api,result,history?.action),
        canUndo:result.session.canUndo,canRedo:result.session.canRedo,readOnly:false,capabilities:serviceCapabilities()};
    });
  }

  async commitDeletion(sessionId,clientId,input,replyFormat){return this.#commitPlanned(sessionId,clientId,input,'deletion',replyFormat);}

  async commitParticipants(sessionId,clientId,input,replyFormat){return this.#commitPlanned(sessionId,clientId,input,'participants',replyFormat);}

  async commitCanvasNode(sessionId,clientId,input,replyFormat){
    if(input?.direct===true)return this.#commitPlanned(sessionId,clientId,captureDirectCanvasNode(input),'canvas-node',replyFormat,'direct-canvas-node');
    return this.#commitPlanned(sessionId,clientId,input,'canvas-node',replyFormat);
  }
  async commitLayerAction(sessionId,clientId,input,replyFormat){
    if(input?.direct===true){
      const request=captureWorkspaceRequest(input);
      if(!isDirectLayerEdit(request.intent))throw Error('此图层操作需要预览。');
      return this.#commitPlanned(sessionId,clientId,request,'layer-action',replyFormat,'direct-layer-edit');
    }
    return this.#commitPlanned(sessionId,clientId,input,'layer-action',replyFormat);
  }
  async commitRecordCreation(sessionId,clientId,input,replyFormat){
    if(input?.direct===true)return this.#commitPlanned(sessionId,clientId,captureDirectRecordCreation(input),'record-creation',replyFormat,'direct-record-creation');
    return this.#commitPlanned(sessionId,clientId,input,'record-creation',replyFormat);
  }
  async commitRelationCreation(sessionId,clientId,input,replyFormat){return this.#commitPlanned(sessionId,clientId,input,'relation-creation',replyFormat);}
  async commitPositionOffset(sessionId,clientId,input,replyFormat){
    if(input?.direct===true)return this.#commitPlanned(sessionId,clientId,captureDirectPositionOffset(input),'position-offset',replyFormat,'direct-position-offset');
    return this.#commitPlanned(sessionId,clientId,input,'position-offset',replyFormat);
  }
  async commitDisplayMove(sessionId,clientId,input,replyFormat){return this.#commitPlanned(sessionId,clientId,input,'display-move',replyFormat);}
  async commitSchemaMigration(sessionId,clientId,input,replyFormat){return this.#commitPlanned(sessionId,clientId,input,'schema-migration',replyFormat);}

  async commitInstanceImport(sessionId,clientId,input,replyFormat){return this.#commitPlanned(sessionId,clientId,input,'instance-import',replyFormat);}

  async commitLiveStyle(sessionId,clientId,input,replyFormat){return this.#commitPlanned(sessionId,clientId,input,'live-style',replyFormat);}

  async commitContext(sessionId,clientId,input,replyFormat){return this.#commitPlanned(sessionId,clientId,input,'context',replyFormat);}
  async commitFieldIntent(sessionId,clientId,input,replyFormat){
    if(input?.direct===true){
      const captured=clone(input);
      if(Object.hasOwn(captured,'previewId'))throw Error('直接字段提交不能同时指定预览');
      return this.#commitPlanned(sessionId,clientId,captured,'field-intent',replyFormat,'direct-field');
    }
    if(typeof input?.previewId!=='string'||!input.previewId.trim())throw Error('操作预览已失效，请重新预览');
    return this.#commitPlanned(sessionId,clientId,input,'field-intent',replyFormat);
  }
  async commitSourceAuthoring(sessionId,clientId,input,replyFormat){
    if(input?.direct===true)
      return this.#commitPlanned(sessionId,clientId,captureDirectSourceCreation(input),'source-authoring',replyFormat,'direct-source-creation');
    return this.#commitPlanned(sessionId,clientId,input,'source-authoring',replyFormat);
  }

  async commitCanvasLink(sessionId,clientId,input,replyFormat){
    if(input?.direct===true)return this.#commitPlanned(sessionId,clientId,captureDirectCanvasLink(input),'canvas',replyFormat,'direct-canvas-link');
    return this.#commitPlanned(sessionId,clientId,input,'canvas',replyFormat);
  }
  async commitRelationReference(sessionId,clientId,input,replyFormat){return this.#commitPlanned(sessionId,clientId,input,'relation-reference',replyFormat);}
  async commitFusion(sessionId,clientId,input,replyFormat){return this.#commitPlanned(sessionId,clientId,input,'fusion',replyFormat);}

  async commitCopy(sessionId,clientId,input,replyFormat){return this.#commitPlanned(sessionId,clientId,input,'copy',replyFormat);}

  async markCut(sessionId, clientId, input) {
    const {session, api} = await this.#client(sessionId, clientId);
    return this.#enqueue(session, async () => {
      if (session.readOnly) throw Error('项目包含尚未验证的资源，当前为只读');
      const current = await api.loadWorkspaceSession(session.manifest.projectId);
      if (current.revision !== input.expectedRevision) throw Error('工作区已变化，请重新选择');
      const controller = new CutPasteHistoryController(api);
      const selection = await controller.cut({sessionKey:sessionId,session:current,projectId:current.workspaceId,
        viewId:input.viewId,displayIds:input.displayIds});
      session.cuts.set(clientId, controller);
      return selection;
    });
  }

  async previewCut(sessionId, clientId, input) {
    const {session, api} = await this.#client(sessionId, clientId);
    return this.#enqueue(session, async () => {
      const controller = session.cuts.get(clientId);
      if (!controller?.selection) throw Error('请先选择要剪切的显示');
      const current = await api.loadWorkspaceSession(session.manifest.projectId);
      if (current.revision !== input.expectedRevision) throw Error('工作区已变化，请重新预览');
      const intent = {selection:controller.selection,targets:clone(input.targets),
        ...(input.targetViewId===undefined?{}:{targetViewId:input.targetViewId}),
        ...(input.removeTransitions===undefined?{}:{removeTransitions:clone(input.removeTransitions)})};
      if(!Array.isArray(intent.targets)||intent.targets.some(target=>!target||typeof target.targetLayerId!=='string'))throw Error('目标位置无效');
      const decoded=projectSession(current);
      const targetViewId=intent.targetViewId??intent.selection.viewId,targetView=decoded.views.find(view=>view.id===targetViewId);
      const inspected=targetView&&inspectAuthoredDisplay(targetView);if(!targetView||inspected?.status!=='authored')throw Error('目标图层不可用');
      const targets=new Set(intent.targets.map(target=>target.targetLayerId));
      const {positions}=await readLayerGeometry(decoded,targetView,inspected.config,{positionsFor:targets});
      const required=[];let config=inspected.config;
      for(const layerId of targets){
        const layer=config.layers.find(item=>item.id===layerId);if(!layer)throw Error('目标图层已不存在');
        if(authoredLayerModeOf(config,layer.id)!=='auto')continue;
        const changed=intent.targets.some(target=>{
          if(target.targetLayerId!==layerId)return false;
          const node=config.nodeDisplays.find(item=>item.id===target.id),point=node&&positions.get(node.id);
          return intent.selection.viewId!==targetViewId||!node||node.layerId!==layerId||!point||point.x!==target.x||point.y!==target.y;
        });
        if(changed){required.push({id:layer.id,name:layer.name});config=planAuthoredLayerLayout(config,layerId,'manual',positions);}
      }
      const preludeOperations=required.length?[{type:'view.edit',viewId:targetView.id,operations:[{type:'view.setting',key:'authoredDisplay',value:config}]}]:[];
      const preview = await controller.preview({sessionKey:sessionId,session:current,requestId:input.requestId,
        targets:intent.targets,targetViewId:intent.targetViewId,removeTransitions:intent.removeTransitions,preludeOperations});
      const previewId = randomUUID();
      registerPreview(session,previewId,{kind:'cut',clientId,revision:current.revision,requestId:input.requestId,intent,preview,controller,canCommit:preview.canCommit,requiresConfirmation:required});
      const {token,command,...summary} = preview;
      return {previewId,revision:current.revision,intent:clone(intent),...clone(summary),requiresConfirmation:required};
    });
  }

  async cancelCut(sessionId, clientId, previewOnly=false) {
    const {session} = await this.#client(sessionId, clientId);
    return this.#enqueue(session, async () => {
      const controller=session.cuts.get(clientId);
      if(controller){if(previewOnly)controller.cancelPaste();else{controller.cancel();session.cuts.delete(clientId);}}
      for(const [id,item] of session.previews)if(item.kind==='cut'&&item.clientId===clientId)session.previews.delete(id);
      return {cancelled:true};
    });
  }

  async commitCut(sessionId,clientId,input,replyFormat){return this.#commitPlanned(sessionId,clientId,input,'cut',replyFormat);}

  async export(sessionId, clientId, expectedRevision) {
    const {session, api} = await this.#readClient(sessionId, clientId);
    return this.#enqueue(session, async () => {
      const current = await api.loadWorkspaceSession(session.manifest.projectId);
      if (current.revision !== expectedRevision) throw Error('工作区已变化，请重新保存');
      const project=await session.loadProject();
      if (session.readOnly) return {revision:current.revision, bytes:Uint8Array.from(project.originalBytes)};
      const document = await replaceEditedProjectWorkspace(project,current.workspace);
      document.manifest.name=session.manifest.name;
      return {revision:current.revision, bytes:await encodeProject(document)};
    });
  }
}
