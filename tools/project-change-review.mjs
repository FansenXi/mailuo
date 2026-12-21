import {sameValue} from '../dist/workspace-commands/src/value-equality.js';

const display=value=>typeof value==='string'?value:JSON.stringify(value)??'—';

// Labels describe a server-computed diff. They never replace the reviewed
// transaction or allow the proposer to supply its own before/after values.
export function reviewChanges(workspace,changes){
  const records=new Map(workspace.records.map(r=>[r.id,r]));
  const sources=new Map(workspace.sources.map(s=>[s.id,s.title]));
  const types=new Map([...workspace.schema.recordTypes,...workspace.schema.relationTypes].map(t=>[t.id,t]));
  const views=new Map(workspace.views.map(v=>[v.id,v]));
  for(const {kind,id,after} of changes){
    if(kind==='record')records.set(id,after);
    if(kind==='source')sources.set(id,after.title);
    if(after?.label&&after?.roles&&!after.typeId)types.set(id,after);
  }
  const title=item=>item?.fields?.name||item?.fields?.title||item?.title||item?.label;
  const name=id=>title(records.get(id))||id;
  const describe=relation=>{
    if(!relation)return '';
    return (relation.mailuoSemantics?.items??[relation]).map(s=>{
      const type=types.get(s.relationTypeId??s.typeId);
      const roles=Object.entries(s.roles).map(([key,ids])=>
        (type?.roles?.[key]?.label||key)+' '+ids.map(name).join('、'));
      return [type?.label||s.relationTypeId||s.typeId,...roles].join(' · ');
    }).join('\n');
  };
  return changes.map(change=>{
    const {kind,id,before,after}=change,view=kind==='view'?views.get(id):undefined;
    const label=display(title(after)||view?.label||(view?'当前图':kind==='relation'?'':id));
    const lines=[];
    if(kind==='source')lines.push(after.uri||after.url||after.archive_id);
    if(kind==='record'){
      const fields=types.get(after.typeId)?.fields??[];
      for(const [key,value] of Object.entries(after.fields)){
        const old=before?.fields[key];
        if(before?sameValue(old,value):value===label&&!after.mailuoFieldSources)continue;
        const field=fields.find(f=>f.id===key)?.label||key;
        lines.push(field+'　'+(before?display(old)+' → ':'')+display(value));
        const cited=after.mailuoFieldSources?.fields?.find(item=>item.fieldId===key);
        if(cited)lines.push('依据　'+cited.sourceIds.map(key=>sources.get(key)||key).join('、'));
      }
    }
    if(kind==='relation'){
      if(before)lines.push('原　'+describe(before));
      lines.push((before?'改　':'')+describe(after));
    }
    if(kind==='view'){
      const layers=new Map(view?.authoredDisplay?.layers.map(l=>[l.id,l.name]));
      for(const d of after.nodeDisplays??[])lines.push([layers.get(d.layerId),name(d.entityId)].filter(Boolean).join(' › '));
      if(after.relationDisplays?.length)lines.push('更新 '+after.relationDisplays.length+' 处连线');
    }
    return {...change,label,lines:lines.filter(Boolean)};
  });
}
