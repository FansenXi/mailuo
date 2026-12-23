import {finish,type Work} from '../../../../../packages/core-model/src/work-steps.js';
import type {Workspace} from '../../workspace.js';
import {readExchange,verifiedExchange} from '../../workspace-exchange.js';
import {createPanelReader,indexLayerDisplays} from '../../editor-panel-data.js';
import {prepareReferences,type referenceIndex} from '../records/reference-options.js';
import {recordAppearancesSteps,type recordAppearances} from '../../edit-display-focus.js';
import {hasFrozenJsonProof} from '../../../../../packages/core-model/src/json-data.js';
import {inspectAuthoredDisplay,readAuthoredDisplay} from '../../../../../packages/view-engine/src/index.js';
import {yieldCanvasTask} from '../../canvas-schedule.js';

function inspect(ws:Workspace){
  const config=readAuthoredDisplay(ws.view);
  return config&&hasFrozenJsonProof(config)?{status:'authored' as const,config}:inspectAuthoredDisplay(ws.view);
}
type Index=ReturnType<typeof referenceIndex>;
function* names(rows:Index['raw']){
  const result=new Map<string,string>();
  for(const row of rows){
    result.set(row.id,row.label);
    if((result.size&1023)===0)yield;
  }
  return result;
}
function* directory(ws:Workspace|null,prior?:Directory):Work<Directory>{
  const authoredView=ws?inspect(ws):undefined;
  const authoredConfig=authoredView?.status==='authored'?authoredView.config:undefined;
  const old=prior?.authoredConfig;
  const shared=old&&authoredConfig&&old.layers===authoredConfig.layers&&
    old.nodeDisplays===authoredConfig.nodeDisplays&&old.relationDisplays===authoredConfig.relationDisplays;
  const {layerGroups,nodeById}=shared?prior!:yield* indexLayerDisplays(authoredConfig);
  return {authoredView,authoredConfig,layerGroups,nodeById};
}
type DisplayIndex=ReturnType<typeof indexLayerDisplays> extends Work<infer Rows>?Rows:never;
type Directory=DisplayIndex&{
  authoredView:ReturnType<typeof inspect>|undefined;
  authoredConfig:ReturnType<typeof readAuthoredDisplay>;
};
type Catalog=Directory&{
  index:Index;
  relationsList:Workspace['exchangeState']['raw']['relations'];
  views:Workspace['exchangeState']['raw']['views']|undefined;
  appearances:ReturnType<typeof recordAppearances>;
  referenceRecordNames:Map<string,string>;
  referenceSourceNames:Map<string,string>;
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
    const dir=yield* directory(ws,previous);
    const views=readExchange(ws?.exchangeState)?.views;
    // The frozen list already owns iteration order. Keep the same reference
    // when only record fields change. Editable drafts use their panel copy.
    const relationsList=(ws&&verifiedExchange(ws.exchangeState)?.relations)??[...panel?.snapshot.relations.values()??[]];
    const appearances=previous&&previous.views===views?previous.appearances:
      yield* recordAppearancesSteps(views?.map(readAuthoredDisplay)??[]);
    yield;
    const index=yield* prepareReferences(ws,panel,dir.authoredConfig,previous?.index);
    yield;
    const records=index.options['record-reference'],sources=index.options['source-reference'];
    const referenceRecordNames=previous?.index.options['record-reference']===records?previous.referenceRecordNames:yield* names(records);
    const referenceSourceNames=previous?.index.options['source-reference']===sources?previous.referenceSourceNames:yield* names(sources);
    yield;
    const result={...dir,index,views,relationsList,appearances,referenceRecordNames,referenceSourceNames};
    if(ws&&verifiedExchange(ws.exchangeState))complete.set(ws,result);
    return result;
  }
  function read(ws:Workspace|null){
    const cached=lookup(ws);
    if(cached)return cached;
    return finish(build(ws));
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
