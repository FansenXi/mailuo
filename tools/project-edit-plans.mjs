import {sameOrderedJson,sameValue} from '../dist/workspace-commands/src/value-equality.js';
import {retainTopicParents} from '../dist/view-engine/src/topic-integrity.js';
import {requireJsonValue} from '../dist/workspace-commands/src/json-data.js';
import {SchemaRegistry} from '../dist/schema-engine/src/index.js';
import {WorkspaceEditor} from '../dist/command-engine/src/index.js';
import {readAuthoredDisplay,inspectAuthoredDisplay,inspectAuthoredLayerDepths,inspectAuthoredLayerSpaces,createAuthoredLayerWithDepth,createInitialAuthoredLayer,ensureAuthoredLayerSpaces,planAuthoredLayerRemoval,planNodeDisplayOffset,setAuthoredLayerSpace} from '../dist/view-engine/src/index.js';
import {synchronizeSemanticDisplay} from '../dist/view-engine/src/semantic-display.js';
import {directPair} from '../dist/core-model/src/relation-semantics.js';
import {IncrementalLayout} from '../dist/layout-engine/src/index.js';
import {defaultNodeOperations} from '../dist/workspace-commands/src/default-authoring.js';
import {workspaceStartingViews} from '../dist/workspace-commands/src/structural-view-plan.js';
import {planNewLayerDisplay} from '../dist/workspace-commands/src/layer-authoring.js';
import {planCanvasNodeIntent} from '../dist/workspace-commands/src/canvas-node-create.js';
import {resolvePresentation} from '../dist/presentation-engine/src/index.js';
import {planFieldIntent} from './field-intent-plan.mjs';
import {assertManualLayerPositions,assignNewManualLayerPositions,authoredLayerLayoutMode,authoredLayerModeOf,automaticLayerConfirmation,planAuthoredLayerLayout} from '../dist/view-engine/src/authored-layer-layout.js';
import {inspectAuthoredLayerGeometry,prepareAuthoredLayerPositions,deriveAuthoredLayerPlan,parseSpatialConfig,parseVisuals} from '../dist/spatial-engine/src/index.js';

// Derive commands from the verified snapshot and scoped lookups. No session writes, receipts or file access.
// Layer editor bindings choose concrete displays for some or all participants.
// A role belongs to one assertion, but its chosen endpoint carries every
// assertion in the pair. Never infer a binding for an omitted participant.
function bindLayerRelation(config,display,relation){
  if(!relation||!config.layers.some(l=>l.id===display.layerId)||config.relationDisplays.some(d=>d.id===display.id))
    throw Error('关系或图层已变化，请重新选择。');
  if(!Array.isArray(display.branches)||!display.branches.length)throw Error('请为要显示的角色选择已有节点。');
  for(const branch of display.branches){
    const binding=branch.semanticId===undefined?relation:relation.mailuoSemantics?.items.find(item=>item.id===branch.semanticId);
    if(!binding||!Object.hasOwn(binding.roles,branch.role)||!binding.roles[branch.role].includes(branch.participantId)||
      !config.nodeDisplays.some(n=>n.id===branch.nodeDisplayId&&n.entityId===branch.participantId&&n.layerId===display.layerId))
      throw Error('请为每个关系角色选择同一图层内匹配的节点。');
  }
  if(directPair(relation)){
    const ends=d=>[...new Set(d.branches.map(b=>b.nodeDisplayId))].sort();
    const selected=ends(display);
    if(config.relationDisplays.some(d=>d.layerId===display.layerId&&d.relationId===display.relationId&&sameValue(ends(d),selected)))
      throw Error('这些节点之间已显示这条关系。');
  }
  return synchronizeSemanticDisplay(display,relation,relation);
}
function withInitialLayerDepths(before,config){
  if(before.status==='authored')return config;
  let working={...config,layers:[]};
  for(const layer of config.layers)working=Object.hasOwn(layer,'mailuoLayerDepth')
    ?{...working,layers:[...working.layers,layer]}:createAuthoredLayerWithDepth(working,layer);
  return {...config,layers:working.layers};
}

function lockMissingLayerSpaces(config,prepared,targetLayerId){
  const spaces=inspectAuthoredLayerSpaces(config).spaces;
  const plan=deriveAuthoredLayerPlan(config,prepared.layout,prepared.unitScale,undefined,id=>spaces.get(id));
  // The median extent and cross-layer anchors couple every populated layer, including hidden ones.
  // An empty layer has no placement to preserve unless it is receiving a moved display.
  const affected=new Set(config.nodeDisplays.map(node=>node.layerId));
  if(targetLayerId)affected.add(targetLayerId);
  const transforms=new Map();
  for(const [id,{scale,originX,originY}] of plan.transforms){
    if(!affected.has(id))continue;
    // A centred bounding box can yield -0, which cannot round-trip through JSON.
    transforms.set(id,{scale,originX:originX===0?0:originX,originY:originY===0?0:originY});
  }
  return ensureAuthoredLayerSpaces(config,transforms);
}

// Only a missing transform or a requested automatic point depends on the
// solver. A conversion to automatic placement discards the target's points.
// Manual moves need the target plane, even when other layers are automatic.
export async function readLayerGeometry(decoded,view,config,{positionsFor,lockFor,arrangement}){
  const input={view,snapshot:decoded.snapshot,schema:decoded.schema.toJSON()};
  const {spaces,issues}=inspectAuthoredLayerSpaces(config);
  const pinned=lockFor===undefined||(spaces.has(lockFor)&&config.nodeDisplays.every(node=>spaces.has(node.layerId)));
  const wanted=new Set(positionsFor);
  const requested=config.nodeDisplays.filter(node=>wanted.has(node.layerId));
  if(!issues.length&&pinned&&requested.every(node=>node.position)&&
      config.layers.every(layer=>!wanted.has(layer.id)||authoredLayerModeOf(config,layer.id)==='manual')){
    // No placement can depend on text or styles once the requested
    // coordinates and transforms are fixed. Still check the full view.
    if(inspectAuthoredLayerGeometry(input).status!=='authored')throw Error('图层排布不可用');
    return {config,positions:new Map(requested.map(node=>[node.id,node.position]))};
  }
  const prepared=await prepareAuthoredLayerPositions(input,arrangement);
  if(prepared.status!=='authored')throw Error('图层排布不可用');
  return {config:lockFor===undefined?config:lockMissingLayerSpaces(config,prepared,lockFor),
    positions:prepared.layout.nodePositions};
}

// Only called with a session issued by this authority's history API. The
// document has passed the complete versioned decode and is deeply frozen.
// Build transient indexes for this one preview. A command that needs a
// mutable editor gets its own detached instance. Nothing is cached by ID.
export function projectSession(current){
  const {workspace}=current;
  if(workspace.format!=='mailuo-workspace'||workspace.formatVersion!=='0.5.3'||!Object.isFrozen(workspace))
    throw Error('当前会话需要已验证的工作区');
  const index=rows=>new Map(rows.map(item=>[item.id,item]));
  let graph,registry,editor;
  return {
    views:workspace.views,
    get snapshot(){return graph??={records:index(workspace.records),relations:index(workspace.relations),
      sources:index(workspace.sources),revision:0};},
    get schema(){return registry??=SchemaRegistry.fromWorkspace(workspace.schema);},
    get editor(){return editor??=new WorkspaceEditor(this.snapshot,this.schema,{allowIncompleteRelations:true});},
  };
}

export function fieldFocus(clientId,intent){
  const targets=JSON.stringify((intent.edits??[]).map(item=>[item.kind,item.id,item.field]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))));
  return {key:JSON.stringify([clientId,intent.groupId]),targets};
}

// Both preview and direct submission resolve a focus group against the same
// verified session, including its original baseline and target set.
export function planFieldAction(clientId,current,input,focusFor,fieldGroups){
  const intent=structuredClone(input.intent);requireJsonValue(intent,'field intent');
  if(typeof input.requestId!=='string'||!input.requestId.trim()||typeof intent.groupId!=='string'||!intent.groupId.trim())throw Error('字段请求身份无效');
  let basis=current.workspace;
  const fieldGroup=fieldFocus(clientId,intent);
  const focus=focusFor(intent.groupId);
  if(focus){
    if(fieldGroups?.get(fieldGroup.key)!==fieldGroup.targets)throw Error('字段焦点目标已变化，请重新输入。');
    basis=focus;
  }
  return {intent,action:{kind:'edit',groupId:intent.groupId,operations:planFieldIntent(basis,intent)},fieldGroup};
}

// Both the interactive preview and a direct visibility change use the
// authoritative view, including the same position and layer validations.
export async function planLayerAction(initialPreview,clientId,current,intent,arrangement){
  const decoded=projectSession(current);
  const view=workspaceStartingViews(decoded.views).find(item=>item.id===intent.viewId);
  if(!view)throw Error('视图已不存在');
  const inspected=inspectAuthoredDisplay(view);
  if(inspected.status==='occupied')throw Error('图层字段包含无法识别的数据。');
  const initial=inspected.status==='absent'?initialPreview:undefined;
  if(inspected.status==='absent'&&(!initial||initial.kind!=='initial-layer'||initial.clientId!==clientId||initial.revision!==current.revision||initial.viewId!==view.id))throw Error('图层初始预览已失效，请重新打开。');
  const before=inspected.status==='authored'?inspected.config:initial.config,action=intent.action;
  if(!before||!action)throw Error('图层操作无效');
  const requiresConfirmation=action.type==='set-layout'&&action.mode==='auto'
    ?automaticLayerConfirmation(before,action.id):[];
  const plan=edit=>({historyAction:{kind:'edit',...(intent.groupId?{groupId:intent.groupId}:{}),
    operations:[{type:'view.edit',viewId:view.id,operations:[edit]}]},requiresConfirmation});
  let next;
  if(action.type==='add-layer'){
    if(!action.name.trim()||before.layers.some(layer=>layer.id===action.id))throw Error('图层名称或身份无效。');
    if(action.autoLayout!==undefined&&typeof action.autoLayout!=='boolean')throw Error('图层排布选择无效。');
    next={...before,layers:[...before.layers,{id:action.id,name:action.name,visible:true,mailuoLayoutMode:action.autoLayout===false?'manual':'auto'}]};
  }else if(action.type==='set-layout'){
    if(action.mode!=='auto'&&action.mode!=='manual')throw Error('图层排布选择无效。');
    const {config,positions}=await readLayerGeometry(decoded,view,before,{
      positionsFor:action.mode==='manual'?[action.id]:[],lockFor:action.id,arrangement});
    next=planAuthoredLayerLayout(config,action.id,action.mode,positions);
  }else if(action.type==='visibility'){
    if(typeof action.visible!=='boolean'||!before.layers.some(layer=>layer.id===action.id))throw Error('图层已不存在。');
    // Relative operations require the current stored view as their base.
    // Initial drafts and focus groups use the full replacement below.
    if(inspected.status==='authored'&&!intent.groupId){
      assertManualLayerPositions(before);
      return plan({type:'layer.visibility.set',id:action.id,visible:action.visible});
    }
    next={...before,layers:before.layers.map(layer=>layer.id===action.id?{...layer,visible:action.visible}:layer)};
  }else if(action.type==='rename-layer'){
    if(typeof action.name!=='string'||!action.name.trim()||!before.layers.some(layer=>layer.id===action.id))throw Error('图层名称或身份无效。');
    next={...before,layers:before.layers.map(layer=>layer.id===action.id?{...layer,name:action.name}:layer)};
  }else if(action.type==='add-node'){
    if(!before.layers.some(layer=>layer.id===action.display.layerId)||!decoded.snapshot.records.has(action.display.entityId)||before.nodeDisplays.some(item=>item.id===action.display.id))throw Error('节点或图层已变化，请重新选择。');
    next={...before,nodeDisplays:[...before.nodeDisplays,action.display]};
  }else if(action.type==='remove-node'){
    const node=before.nodeDisplays.find(item=>item.id===action.id&&item.entityId===action.entityId);
    if(!node)throw Error('节点显示已变化，请重新选择。');
    if(before.relationDisplays.some(display=>display.branches.some(branch=>branch.nodeDisplayId===node.id))||before.transitions?.some(route=>route.upperNodeDisplayId===node.id||route.lowerNodeDisplayId===node.id))throw Error('请先移除引用此显示的关系或层间对应。');
    next={...before,nodeDisplays:retainTopicParents(before.nodeDisplays.filter(item=>item.id!==node.id))};
  }else if(action.type==='add-relation'){
    const display=bindLayerRelation(before,action.display,decoded.snapshot.relations.get(action.display.relationId));
    next={...before,relationDisplays:[...before.relationDisplays,display]};
  }else if(action.type==='remove-branch'){
    const display=before.relationDisplays.find(item=>item.id===action.displayId);
    if(!display||!display.branches.some(branch=>branch.id===action.branchId))throw Error('关系分支已变化，请重新选择。');
    const relation=decoded.snapshot.relations.get(display.relationId);
    if(relation?.mailuoSemantics?.items.length>1)throw Error('多语义关系不能单独移除一条分支，请编辑语义或移除整处显示。');
    const branches=display.branches.filter(branch=>branch.id!==action.branchId);
    next={...before,relationDisplays:before.relationDisplays.flatMap(item=>item.id!==display.id?[item]:branches.length?[{...item,branches}]:[])};
  }else if(action.type==='transitions'){
    if(!sameValue(before.transitions??[],action.before))throw Error('层间对应已变化，请重新选择。');
    next={...before,transitions:action.after};
  }else if(action.type==='remove-layer'){
    if(!sameValue(before,action.expected))throw Error('图层或影响内容已变化，请重新预览。');
    next=planAuthoredLayerRemoval(before,action.id).config;
  }else throw Error('不支持的图层操作');
  const oldIds=new Set(inspected.status==='authored'?inspected.config.layers.map(layer=>layer.id):[]);
  let working={...next,layers:next.layers.filter(layer=>oldIds.has(layer.id))};
  for(const layer of next.layers)if(!oldIds.has(layer.id)){
    working=Object.hasOwn(layer,'mailuoLayerDepth')?{...working,layers:[...working.layers,layer]}:createAuthoredLayerWithDepth(working,layer);
    // decodeWorkspaceV3 has already checked raw.formatVersion. New manual
    // layers start in the same units used for picking on their empty plane.
    // Automatic layouts keep their adaptive scale until switched to manual.
    if(authoredLayerModeOf(working,layer.id)==='manual'&&!Object.hasOwn(layer,'mailuoLayerSpace'))
      working=setAuthoredLayerSpace(working,{type:'layer.space.set',id:layer.id,scale:parseSpatialConfig(view).unitScale,originX:0,originY:0});
  }
  const byId=new Map(working.layers.map(layer=>[layer.id,layer]));
  next={...next,layers:next.layers.map(layer=>byId.get(layer.id))};
  next=assignNewManualLayerPositions(before,next);
  return plan({type:'view.setting',key:'authoredDisplay',value:next});
}

export function planRecordCreationAction(current,intent,createId){
  requireJsonValue(intent,'record creation');
  const decoded=projectSession(current),view=workspaceStartingViews(decoded.views).find(item=>item.id===intent?.viewId);
  if(!view||typeof intent.recordId!=='string'||!intent.recordId.trim()||!intent.fields||typeof intent.fields!=='object'||Array.isArray(intent.fields))throw Error('节点创建输入无效');
  const graph=decoded.snapshot,existing=intent.typeId?decoded.schema.getRecordType(intent.typeId):undefined;
  if(graph.records.has(intent.recordId))throw Error('节点标识已存在，请重新操作。');
  if(intent.typeId&&!existing)throw Error('所选类型已不存在，请重新选择。');
  const typeId=existing?.id??createId('type');
  const graphOperations=existing?[{type:'record.upsert',value:{id:intent.recordId,typeId,schemaVersion:existing.version,fields:intent.fields}}]:
    defaultNodeOperations(decoded,{recordId:intent.recordId,typeId,name:typeof intent.name==='string'?intent.name:''});
  const inspected=inspectAuthoredDisplay(view);
  if(inspected.status==='occupied')throw Error('图层字段包含无法识别的数据。');
  const initialize=inspected.status==='absent'&&graph.records.size===0&&graph.relations.size===0;
  const initialConfig=initialize?createInitialAuthoredLayer(view,graph,{nodes:[],edges:[]},createId):undefined;
  let operations=[...graphOperations],layerId,displayId;
  if(inspected.status==='authored'||initialConfig){
    layerId=initialConfig?.layers[0]?.id??intent.layerId;
    if(!layerId)throw Error('请先创建一个图层。');
    displayId=createId('node-display');
    const created=planNewLayerDisplay(graph,view,{graphOperations,initialConfig,
      display:{kind:'node',id:displayId,recordId:intent.recordId,layerId}});
    const rawConfig=withInitialLayerDepths(inspected,created);
    const baseline=inspected.status==='authored'?inspected.config:initialConfig??rawConfig;
    const config=assignNewManualLayerPositions(baseline,rawConfig);
    operations.push({type:'view.edit',viewId:view.id,operations:[{type:'view.setting',key:'authoredDisplay',value:config}]});
  }else if(view.semanticProjection!==undefined&&decoded.views.length){
    const projection={nodes:[{renderId:`record:${intent.recordId}`,entityId:intent.recordId,kind:'record'}],edges:[]};
    const updated=new IncrementalLayout().compute(projection,view,{anchorId:intent.anchorId});
    operations.push({type:'view.edit',viewId:view.id,operations:[{type:'position.set',id:intent.recordId,...updated.positions[intent.recordId]}]});
  }
  const record=graphOperations.find(op=>op.type==='record.upsert').value;
  return {action:{kind:'edit',operations},record,typeId,...(layerId?{layerId,displayId}:{})};
}

// A picked point in an established view only appends one display. Keep the
// full setting when this edit also initializes layers or their coordinate
// systems. On legacy mixed layouts a new position can make a layer manual,
// where the add command would require positions for all its older nodes.
function canvasNodeViewOperation(before,created,config,display){
  if(before.status==='authored'&&config===created&&display.kind==='node'&&display.position&&display.fixed===true){
    const unplaced=new Set(config.nodeDisplays.filter(node=>!node.position).map(node=>node.layerId));
    if(!config.layers.some(layer=>unplaced.has(layer.id)&&authoredLayerModeOf(config,layer.id)==='manual')&&
       !inspectAuthoredLayerDepths(config).issues.length&&!inspectAuthoredLayerSpaces(config).issues.length){
      const {id,recordId,layerId,position}=display;
      return {type:'node-display.add',id,recordId,layerId,position};
    }
  }
  return {type:'view.setting',key:'authoredDisplay',value:config};
}

// Preview and direct publication share all graph, layer-space and position
// planning. The supplied factory is private to the trusted request path.
export async function planCanvasNodeAction(current,intent,createId,arrangement){
  const decoded=projectSession(current);
  const view=workspaceStartingViews(decoded.views).find(item=>item.id===intent?.viewId);
  if(!view)throw Error('当前视图已不存在');
  const plan=planCanvasNodeIntent(decoded,view,intent.input,createId);
  const existing=readAuthoredDisplay(view);
  const before=existing?{status:'authored',config:existing}:inspectAuthoredDisplay(view);
  const created=planNewLayerDisplay(decoded.snapshot,view,plan.input);
  let config=withInitialLayerDepths(before,created);
  // Older manual layers can lack a persisted space. Capture the pre-edit
  // transform, while it still matches the plane the author actually clicked.
  if(before.status==='authored'&&plan.input.display.kind==='node'){
    const layerId=plan.input.display.layerId,layer=before.config.layers.find(l=>l.id===layerId);
    if(layer&&!Object.hasOwn(layer,'mailuoLayerSpace')&&authoredLayerModeOf(before.config,layerId)==='manual'){
      const prepared=await prepareAuthoredLayerPositions({view,snapshot:decoded.snapshot,schema:decoded.schema.toJSON()},arrangement);
      if(prepared.status!=='authored')throw Error('图层排布不可用。');
      config={...config,layers:lockMissingLayerSpaces(before.config,prepared,layerId).layers};
    }
  }
  const operation=canvasNodeViewOperation(before,created,config,plan.input.display);
  const action={kind:'edit',operations:[...plan.input.graphOperations,
    {type:'view.edit',viewId:view.id,operations:[operation]}]};
  const record=plan.input.graphOperations.find(op=>op.type==='record.upsert').value;
  return {action,record,recordId:plan.recordId,displayId:plan.displayId,layerId:plan.layerId,typeId:plan.typeId};
}

// Preview and direct offset publication must use the same checked plan.

export function offsetMatchesFocus(focus,viewId,config,operations){
  const before=focus.views.find(view=>view.id===viewId)?.authoredDisplay;
  if(!before||!Array.isArray(before.nodeDisplays))return false;
  const oldNodes=before.nodeDisplays,newNodes=config.nodeDisplays;
  // Keep the nodeDisplays key in place. Its order affects serialized history too.
  if(oldNodes.length!==newNodes.length||!sameOrderedJson({...before,nodeDisplays:null},{...config,nodeDisplays:null}))return false;
  const targets=new Map(operations.flatMap(op=>op.items.map(item=>[item.id,item.position])));
  for(let i=0;i<oldNodes.length;i++){
    const old=oldNodes[i],node=newNodes[i];if(old.id!==node.id)return false;
    const point=targets.get(node.id);
    const moved=value=>point?{...value,fixed:true,position:{...value.position,...point}}:value;
    if(!sameOrderedJson(moved(old),moved(node)))return false;
  }
  return true;
}

export async function planPositionOffset(focusFor,current,intent,arrangement){
  const decoded=projectSession(current),view=workspaceStartingViews(decoded.views).find(item=>item.id===intent.viewId);
  const inspection=view&&inspectAuthoredDisplay(view);
  if(!view||inspection?.status!=='authored'||!Array.isArray(intent.items)||!intent.items.length)throw Error('节点显示不可用');
  const {config}=inspection,byId=new Map(config.nodeDisplays.map(node=>[node.id,node]));
  const positions=new Map(),groups=new Map();
  for(const item of intent.items){
    const node=byId.get(item?.nodeDisplayId??item?.node?.id);
    if(!node||item.node&&!sameValue(node,item.node))throw Error('选中节点的位置已变化，请重新输入');
    positions.set(node.id,item.position);
    const ids=groups.get(node.layerId)??[];ids.push(node.id);groups.set(node.layerId,ids);
  }
  // A manual drag supplies the positions already on screen. Only automatic
  // placement, a missing point or a missing layer transform requires ELK.
  const spaces=inspectAuthoredLayerSpaces(config);
  const nodesByLayer=new Map();
  for(const node of config.nodeDisplays){
    const nodes=nodesByLayer.get(node.layerId)??[];
    nodes.push(node);nodesByLayer.set(node.layerId,nodes);
  }
  const modes=new Map(config.layers.map(layer=>[layer.id,authoredLayerLayoutMode(layer,nodesByLayer.get(layer.id))]));
  const needsLayout=spaces.issues.length>0||config.nodeDisplays.some(node=>!spaces.spaces.has(node.layerId))||
    [...groups.keys()].some(id=>modes.get(id)!=='manual')||[...positions.values()].some(point=>point==null);
  let prepared;
  if(needsLayout){
    prepared=await prepareAuthoredLayerPositions({view,snapshot:decoded.snapshot,schema:decoded.schema.toJSON()},arrangement);
    if(prepared.status!=='authored')throw Error('图层排布不可用');
  }else{
    parseSpatialConfig(view);parseVisuals(view);resolvePresentation(decoded.schema.toJSON(),view);
  }
  for(const [id,point] of positions){
    const currentPoint=point??prepared.layout.nodePositions.get(id);
    if(!currentPoint)throw Error('节点的当前排布不可用');
    positions.set(id,currentPoint);
  }
  if(!intent.delta||!Number.isFinite(intent.delta.x)||!Number.isFinite(intent.delta.y))throw Error('位移无效');
  if(intent.delta.x===0&&intent.delta.y===0)return {intent,positions:[],unchanged:true,requiresConfirmation:[]};
  let next=prepared?lockMissingLayerSpaces(config,prepared):config;const requiresConfirmation=[];
  for(const [layerId,ids] of groups){
    const layer=next.layers.find(item=>item.id===layerId);
    if(!layer)throw Error('图层已不存在');
    if(modes.get(layer.id)==='auto'){
      for(const id of ids)if(!sameValue(positions.get(id),prepared.layout.nodePositions.get(id)))throw Error('节点的当前排布已变化，请重新移动');
      requiresConfirmation.push({id:layer.id,name:layer.name});
      next=planAuthoredLayerLayout(next,layerId,'manual',prepared.layout.nodePositions);
    }
  }
  // The small position operation preserves opaque point metadata and display
  // order. A full setting is still required when layout, spaces, mode or
  // existing depth diagnostics can change the semantics of the edit.
  // A first manual edit may need to pin adaptive spaces. It can still be
  // submitted directly when all populated layers already have authored
  // positions: the same planner freezes them without changing layout mode.
  const directSafe=!requiresConfirmation.length&&!inspectAuthoredLayerDepths(config).issues.length&&
    (!prepared||spaces.issues.length===0&&config.nodeDisplays.every(node=>node.position)&&
      [...nodesByLayer.keys()].every(id=>modes.get(id)==='manual'));
  let granular=!prepared&&directSafe;
  const targetPositions=[],viewOperations=[];
  for(const [layerId,ids] of groups){
    const op=planNodeDisplayOffset(view,ids,positions,intent.delta);
    viewOperations.push(op);
    targetPositions.push(...op.items);
  }
  // Grouped edits replay against the focus baseline, not the last result.
  // Retain the full setting if earlier input also changed a layer transform,
  // layout mode, or any display outside the current selection.
  const focus=granular&&intent.groupId?focusFor(intent.groupId):undefined;
  if(focus&&!offsetMatchesFocus(focus,view.id,config,viewOperations))granular=false;
  if(!granular)for(const op of viewOperations){
    const changed=new Map(op.items.map(item=>[item.id,item.position]));
    next={...next,nodeDisplays:next.nodeDisplays.map(node=>changed.has(node.id)?{...node,fixed:true,position:{...node.position,...changed.get(node.id)}}:node)};
  }
  const action={kind:'edit',...(intent.groupId?{groupId:intent.groupId}:{}),operations:[{type:'view.edit',viewId:view.id,operations:
    granular?viewOperations:[{type:'view.setting',key:'authoredDisplay',value:next}]}]};
  return {intent,action,positions:targetPositions,requiresConfirmation,directSafe};
}
