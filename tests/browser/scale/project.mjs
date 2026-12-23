import {createHash} from 'node:crypto';
import {encodeProject} from '../../../dist/project-files/src/index.js';

// Keep the editable layer size independent of the number of background
// records. Every hidden layer has both manual geometry and relationships.
export async function surveyProject(size,visible,{automatic=false,topology='chain'}={}){
  if(!Number.isSafeInteger(size)||!Number.isSafeInteger(visible)||visible<6||size<visible)throw Error('Expected records >= visible >= 6');
  const layers=[],nodeDisplays=[],relationDisplays=[],records=[],relations=[];
  const type='record.default.survey',link='relation.default.survey';
  let start=0;
  while(start<size){
    const index=layers.length,layerId='plane-'+index,n=Math.min(size-start,index?500:visible);
    layers.push({id:layerId,name:index?'调查区 '+index:'工作区',visible:!index,mailuoLayoutMode:'manual',
      mailuoLayerDepth:{format:'mailuo-authored-layer-depth',version:1,depth:index?-5.5*index:0},
      mailuoLayerSpace:{format:'mailuo-authored-layer-space',version:1,scale:.01,originX:0,originY:0}});
    const cols=Math.ceil(Math.sqrt(n*1.5)),rows=Math.ceil(n/cols);
    for(let j=0;j<n;j++){
      const k=start+j,id='observation-'+k;
      records.push({id,typeId:type,schemaVersion:1,fields:{name:'站点'+k},revision:1});
      nodeDisplays.push({id:'pin-'+k,entityId:id,layerId,position:{x:140*(j%cols-(cols-1)/2),y:120*(Math.floor(j/cols)-(rows-1)/2)},fixed:true});
      if(!j)continue;
      const relationId='route-'+k;
      const branches=[k-1,k].map((a,i)=>({id:'branch-'+k+'-'+i,role:i?'target':'source',participantId:'observation-'+a,nodeDisplayId:'pin-'+a}));
      relations.push({id:relationId,typeId:link,schemaVersion:1,fields:{},roles:{source:[branches[0].participantId],target:[id]},revision:1});
      relationDisplays.push({id:'line-'+k,layerId,relationId,branches});
    }
    start+=n;
  }
  if(!['chain','star','dense'].includes(topology))throw Error('Unknown topology');
  if(topology==='star'){
    for(let i=0;i<relations.length;i++){
      const start=relationDisplays[i].layerId==='plane-0'?0:
        visible+(Number(relationDisplays[i].layerId.slice(6))-1)*500;
      const id='observation-'+start;
      relations[i].roles.source[0]=id;
      Object.assign(relationDisplays[i].branches[0],{participantId:id,nodeDisplayId:'pin-'+start});
    }
  }
  if(topology==='dense'){
    // Four additional forward neighbours on the editable layer.
    for(let k=0;k<visible;k++)for(let hop=2;hop<=5&&k+hop<visible;hop++){
      const key=k+'-'+(k+hop),relationId='route-'+key;
      const branches=[k,k+hop].map((a,i)=>({id:'branch-'+key+'-'+i,role:i?'target':'source',participantId:'observation-'+a,nodeDisplayId:'pin-'+a}));
      relations.push({id:relationId,typeId:link,schemaVersion:1,fields:{},roles:{source:[branches[0].participantId],target:[branches[1].participantId]},revision:1});
      relationDisplays.push({id:'line-'+key,layerId:'plane-0',relationId,branches});
    }
  }
  if(automatic){
    layers[0].mailuoLayoutMode='auto';
    for(const node of nodeDisplays.slice(0,visible)){delete node.position;delete node.fixed;}
  }
  const workspace={id:'survey-'+size+'-'+visible,format:'mailuo-workspace',formatVersion:'0.5.3',
    schema:{recordTypes:[{id:type,version:1,label:'站点',fields:[{id:'name',label:'名称',dataType:'string'}]}],
      relationTypes:[{id:link,version:1,label:'待分类关系',roles:{source:{min:1,max:1,label:'起点'},target:{min:1,max:1,label:'终点'}},fields:[]}]},
    records,relations,sources:[],views:[{id:'default',positions:{},authoredDisplay:{format:'mailuo-authored-display',version:1,layers,nodeDisplays,relationDisplays}}],
    exchange:{format:'mailuo-exchange',version:1},mailuoEditorPreferences:{format:'mailuo-editor-preferences',version:1,defaultCanvasRelationTypeId:link}};
  const bytes=Buffer.from(JSON.stringify(workspace)),path='workspace.json';
  const manifest={format:'mailuo-project',formatVersion:1,projectId:workspace.id,name:'地质调查',resources:[{kind:'workspace',path,size:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')}]};
  const buffer=Buffer.from(await encodeProject({manifest,resources:new Map([[path,bytes]])}));
  return {buffer,workspace};
}
