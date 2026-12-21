import type {RecordEntity} from '../../../packages/core-model/src/index.js';
import {legacyPresentation,resolveRecordLabel,type PresentationConfig} from './presentation';

export function getName(record:RecordEntity|undefined,presentation:PresentationConfig=legacyPresentation){
  if(!record)return '';
  const name=resolveRecordLabel(record,presentation);
  return name===record.id?referenceText(record.fields.title)||'未命名记录':name;
}
export function referenceText(value:unknown,maxLength=60){
  const text=typeof value==='string'?value.trim().replace(/\s+/g,' '):typeof value==='number'?String(value):'';
  return text.length>maxLength?text.slice(0,maxLength-1)+'…':text;
}
function deletionCitationLocation(value:unknown,versions:unknown){
  if(!value||typeof value!=='object'||Array.isArray(value))return '未提供定位';
  const locator=value as Record<string,unknown>,page=referenceText(locator.page,80),pageId=referenceText(locator.pageId,80);
  const matching=Array.isArray(versions)?versions.filter(item=>item&&typeof item==='object'&&!Array.isArray(item)&&item.sourceId===locator.sourceId):[];
  const index=matching.findIndex(item=>item.versionId===locator.versionId),version=index>=0?matching[index]:undefined;
  const versionLabel=version?referenceText(version.label):'';
  const pages=Array.isArray(version?.pages)?version.pages:[];
  const matchedPage=pages.find((item:unknown)=>item&&typeof item==='object'&&!Array.isArray(item)&&(item as Record<string,unknown>).pageId===locator.pageId);
  const pageLabel=matchedPage?referenceText(matchedPage.label,80):'';
  const pageNumber=/^(?:p\s*)?(\d+)$/i.exec(page||pageId)?.[1];
  const location=pageLabel&&pageLabel!==pageId?pageLabel:pageNumber?`第 ${pageNumber} 页`:page?`定位：${page}`:pageId?`页 ${pageId}`:'未提供定位';
  const excerpt=referenceText(locator.excerpt,100);
  return [version?(versionLabel&&versionLabel!==locator.versionId?versionLabel:`第 ${index+1} 版`):locator.versionId?`版本 ${locator.versionId}`:'',location,excerpt?`摘录「${excerpt}」`:''].filter(Boolean).join(' · ');
}
export function deletionCitationSummary(value:unknown,versions:unknown,names:ReadonlyMap<string,string>){
  if(!value||typeof value!=='object'||Array.isArray(value))return '引文信息不可用';
  const citation=value as Record<string,unknown>;
  const locations=[{label:'当前定位',value:citation.locator},...(citation.originalLocator?[{label:'原始定位',value:citation.originalLocator}]:[]),
    ...(Array.isArray(citation.history)?citation.history.map((item,index)=>({label:`历史定位 ${index+1}`,value:item})):[])];
  return locations.map(item=>{const loc=item.value&&typeof item.value==='object'&&!Array.isArray(item.value)?item.value as Record<string,unknown>:{};
    const id=typeof loc.sourceId==='string'?loc.sourceId:'';
    return `${item.label}：${id?(names.get(id)??`找不到来源：${id}`):'未标明来源'} · ${deletionCitationLocation(item.value,versions)}`;
  }).join('；');
}
