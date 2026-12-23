import type {Workspace} from '../../workspace.js';
import {readExchange,verifiedExchange} from '../../workspace-exchange.js';
import {createPanelReader,groupLayerDisplays} from '../../editor-panel-data.js';
import {referenceIndex} from '../records/reference-options.js';
import {recordAppearances} from '../../edit-display-focus.js';
import {hasFrozenJsonProof} from '../../../../../packages/core-model/src/json-data.js';
import {inspectAuthoredDisplay,readAuthoredDisplay} from '../../../../../packages/view-engine/src/index.js';
import {yieldCanvasTask} from '../../canvas-schedule.js';

function inspect(ws:Workspace){
  const config=readAuthoredDisplay(ws.view);
  return config&&hasFrozenJsonProof(config)?{status:'authored' as const,config}:inspectAuthoredDisplay(ws.view);
}
type Index=ReturnType<typeof referenceIndex>;
function names(rows:Index['raw']){
  const result=new Map<string,string>();
  for(const row of rows)result.set(row.id,row.label);
  return result;
}
function directory(ws:Workspace|null){
  const authoredView=ws?inspect(ws):undefined;
  const authoredConfig=authoredView?.status==='authored'?authoredView.config:undefined;
  const layerGroups=groupLayerDisplays(authoredConfig);
  return {authoredView,authoredConfig,layerGroups};
}
type Catalog=ReturnType<typeof directory>&{
  index:Index;
  views:Workspace['exchangeState']['raw']['views']|undefined;
  appearances:ReturnType<typeof recordAppearances>;
  referenceRecordNames:ReturnType<typeof names>;
  referenceSourceNames:ReturnType<typeof names>;
};

// A single window owns its detached panel maps. Completed indexes are keyed
// by the exact workspace, including the view; intermediate steps are private.
// Reading a preview or opening a file follows the same steps synchronously.
export function createWorkspaceCatalog(nextTask=yieldCanvasTask,now=()=>performance.now()){
  const readPanel=createPanelReader();
  const complete=new WeakMap<Workspace,Catalog>();
  function lookup(ws:Workspace|null){
    return ws&&verifiedExchange(ws.exchangeState)?complete.get(ws):undefined;
  }
  function* build(ws:Workspace|null,previous?:Catalog):Generator<void,Catalog>{
    const panel=ws?readPanel(ws.editor):undefined;
    yield;
    const dir=directory(ws);
    const views=readExchange(ws?.exchangeState)?.views;
    const appearances=previous&&previous.views===views?previous.appearances:
      recordAppearances(views?.map(readAuthoredDisplay)??[]);
    yield;
    const index=referenceIndex(ws,panel,dir.authoredConfig,previous?.index);
    yield;
    const records=index.options['record-reference'],sources=index.options['source-reference'];
    const referenceRecordNames=previous?.index.options['record-reference']===records?previous.referenceRecordNames:names(records);
    const referenceSourceNames=previous?.index.options['source-reference']===sources?previous.referenceSourceNames:names(sources);
    yield;
    const result={...dir,index,views,appearances,referenceRecordNames,referenceSourceNames};
    if(ws&&verifiedExchange(ws.exchangeState))complete.set(ws,result);
    return result;
  }
  function read(ws:Workspace|null){
    const cached=lookup(ws);
    if(cached)return cached;
    const work=build(ws);
    let step=work.next();
    while(!step.done)step=work.next();
    return step.value;
  }
  async function prepare(ws:Workspace,prior:Workspace,started:number){
    if(!verifiedExchange(ws.exchangeState)||lookup(ws))return started;
    const work=build(ws,lookup(prior));
    do{
      if(now()-started>=5){
        await nextTask();
        started=now();
      }
    }while(!work.next().done);
    return started;
  }
  return {read,prepare,readPanel};
}
