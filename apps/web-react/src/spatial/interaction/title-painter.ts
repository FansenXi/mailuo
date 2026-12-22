import type {SpatialNode} from '../../../../../packages/spatial-engine/src/index.js';
import type {LabelRecord} from '../contracts.js';
import type {canvasButtonGroup} from './canvas-button-group.js';
import type {LabelLayerProps,ScreenPositionEntry} from './label-contracts.js';
import type {KeyStrip} from './relation-pairs.js';
import type {LabelRect} from './label-collision.js';
import {TITLE_PADDING_X,TITLE_PADDING_Y,type TopicTitleSize,type placeEditingTopicTitle} from './label-placement.js';
import {spatialReading} from '../../preview-reading.js';

export interface LabelElement {
  el:HTMLDivElement;
  leader:HTMLDivElement;
  badge?:HTMLButtonElement;
  leadingWidth:number;
  text:HTMLSpanElement;
  sub:HTMLSpanElement;
  record:LabelRecord;
  node:SpatialNode;
  widths:Map<number,{text:string;width:number}>;
}

export interface Candidate {
  key:string;
  element:LabelElement;
  node:SpatialNode;
  record:LabelRecord;
  priority:number;
  weight:number;
  anchorX:number;
  anchorY:number;
  ndcZ:number;
  selected:boolean;
  hovered:boolean;
  emphasized:boolean;
  relationEndpoint:boolean;
  /** Direct reading subject/target on another layer; gets collision-priority label positions. */
  readingTarget:boolean;
  peer:boolean;
  editingTopic:boolean;
  previousTopic?:ScreenPositionEntry;
  fontSize:number;
  radius:number;
  wrapped:boolean;
  topicSizes?:TopicTitleSize[];
  fullWidth:number;
  outward?:'left'|'right';
  relaxedVertical?:'above'|'below';
  detail?:string;
  titleWidth:number;
  titleHeight:number;
  width:number;
  height:number;
}

const clamp=(value:number,min:number,max:number)=>value<min?min:value>max?max:value;

/** One painter per frame. No measurement or collision decision can depend
 * on a style just written to the DOM. */
export function titlePainter(current:LabelLayerProps,books:ReturnType<typeof canvasButtonGroup>,trail:ReadonlySet<string>){
  const reading=current.readingContext??current.adapter?.editAttention;
  const stacked=!!reading&&spatialReading(reading.scope);
  const authored=!!current.adapter?.authoredLayers;
  const {frames,layerWeights}=current.runtime;
  const focusingRoute=current.hoveredRenderId&&reading?.targetRenderIds.has(current.hoveredRenderId);
  return (candidate:Candidate,rect:LabelRect,strip:KeyStrip|undefined,topicPlacement:ReturnType<typeof placeEditingTopicTitle>,optical:number)=>{
    const {el,sub}=candidate.element;
    const layer=candidate.node.layerId;
    const active=candidate.selected||candidate.hovered;
    if(el.style.display!=='block')el.style.display='block';
    if(el.dataset.visible!=='true')el.dataset.visible='true';
    const transform=`translate3d(${rect.x}px, ${rect.y}px, 0)`;
    if(el.style.transform!==transform)el.style.transform=transform;
    const badge=candidate.element.badge;
    const leftPadding=(TITLE_PADDING_X+candidate.element.leadingWidth)+'px';
    if(el.style.paddingLeft!==leftPadding)el.style.paddingLeft=leftPadding;
    const rightPadding=(TITLE_PADDING_X+(strip?.placement==='below'?0:strip?.width??0))+'px';
    if(el.style.paddingRight!==rightPadding)el.style.paddingRight=rightPadding;
    el.classList.toggle('has-relation-keys',!!strip);
    if(badge&&candidate.node.entityId&&current.contentRecordIds?.has(candidate.node.entityId)&&current.onOpenNodeContent&&
      (reading?.scope!=='overhead'||!!frames.get(candidate.key)?.visible)){
      if(badge.style.display!=='block')badge.style.display='block';
      const badgePosition=`translate3d(${rect.x}px,${rect.y}px,0)`;
      if(badge.style.transform!==badgePosition)badge.style.transform=badgePosition;
      books.visible(badge,candidate.selected||!!current.readingContext&&layer===reading?.layerId);
      const label=`读取 ${candidate.record.label} 的正文、笔记或引文`;
      if(badge.getAttribute('aria-label')!==label)badge.setAttribute('aria-label',label);
      // Give the opening plane a distinct, directly actionable book icon.
      const entry=!!current.readingContext&&!reading?.subjectRenderId&&layer===reading?.layerId;
      badge.toggleAttribute('data-reading-entry',entry);
      badge.toggleAttribute('data-reading-selected',!entry&&candidate.selected&&!!current.showNodeContentAction);
      el.toggleAttribute('data-reading-entry',entry);
    }else{
      if(el.hasAttribute('data-reading-entry'))el.removeAttribute('data-reading-entry');
      if(badge)badge.style.display='none';
    }
    const leader=candidate.element.leader;
    const fromX=clamp(candidate.anchorX,rect.x,rect.x+rect.width),fromY=clamp(candidate.anchorY,rect.y,rect.y+rect.height);
    const dx=candidate.anchorX-fromX,dy=candidate.anchorY-fromY,length=Math.hypot(dx,dy);
    const freeLength=length-candidate.radius;
    if(freeLength>8){
      const role=!stacked?'':candidate.selected?'subject':candidate.hovered?'hover':
        trail.has(candidate.key)?'trail':candidate.key===reading?.nextRenderId?'next':
        reading?.relatedRenderIds?.has(candidate.key)?'related':candidate.readingTarget?'route':'peer';
      if(leader.dataset.titleLeader!==role)leader.dataset.titleLeader=role;
      leader.style.display='block';leader.style.width=`${freeLength.toFixed(1)}px`;
      leader.style.transform=`translate3d(${fromX.toFixed(1)}px,${fromY.toFixed(1)}px,0) rotate(${Math.atan2(dy,dx)}rad)`;
    }else leader.style.display='none';
    const opacityScale=candidate.selected?1.15:candidate.hovered?1.08:candidate.readingTarget?1.23:candidate.emphasized?1.05:.95;
    const onTrail=trail.has(candidate.key);
    const fade=focusingRoute&&candidate.readingTarget&&!active&&!onTrail&&candidate.key!==reading?.previousRenderId ? .63 : 1;
    const opacity=(clamp(candidate.weight*opacityScale*fade,0,1)*optical).toFixed(3);
    const leaderOpacity=optical<1?String(optical):'';
    if(leader.style.opacity!==leaderOpacity)leader.style.opacity=leaderOpacity;
    if(el.style.opacity===''||Number(el.style.opacity)!==Number(opacity))el.style.opacity=opacity;
    const foregroundBlur=authored||candidate.node.semanticLevel>0||candidate.relationEndpoint||current.focusContextRenderIds?.has(candidate.key)?0:Math.max(0,(.6-(layerWeights.get(candidate.node.layerId)??1))*3.2);
    const filter=foregroundBlur>.05?`blur(${foregroundBlur.toFixed(2)}px)`:'';
    if(el.style.filter!==filter)el.style.filter=filter;
    const boxWidth=`${rect.width}px`,boxHeight=`${rect.height}px`;
    if(el.style.width!==boxWidth)el.style.width=boxWidth;
    if(el.style.height!==boxHeight)el.style.height=boxHeight;
    const wrap=(topicPlacement?.wrapped??candidate.wrapped)?'normal':'nowrap';
    if(el.style.whiteSpace!==wrap)el.style.whiteSpace=wrap;
    const rows=topicPlacement?.rows;
    // A many-row number block should not make the title appear to
    // belong to the row above. Centre its text against the marker.
    const spare=strip&&strip.placement!=='below'&&rows?Math.max(0,strip.height-Math.ceil(candidate.fontSize*1.3*rows)):0;
    const topPadding=(TITLE_PADDING_Y+Math.floor(spare/2))+'px';
    if(el.style.paddingTop!==topPadding)el.style.paddingTop=topPadding;
    const clampLines=rows&&rows>1?String(rows):'';
    if(candidate.element.text.style.webkitLineClamp!==clampLines){
      candidate.element.text.style.webkitLineClamp=clampLines;
      candidate.element.text.classList.toggle('wrapped',!!clampLines);
    }
    const hover=String(candidate.hovered&&!candidate.selected);
    if(el.dataset.hovered!==hover)el.dataset.hovered=hover;
    const path=String(onTrail);
    if(el.dataset.readingTrail!==path)el.dataset.readingTrail=path;
    const related=String(!!reading?.relatedRenderIds?.has(candidate.key));
    if(el.dataset.readingRelated!==related)el.dataset.readingRelated=related;
    const previous=String(candidate.key===reading?.previousRenderId);
    if(el.dataset.readingPrevious!==previous)el.dataset.readingPrevious=previous;
    const next=String(candidate.key===reading?.nextRenderId);
    if(el.dataset.readingNext!==next)el.dataset.readingNext=next;
    const target=String(candidate.readingTarget);
    if(el.dataset.readingTarget!==target)el.dataset.readingTarget=target;
    const selected=candidate.selected?'true':'false';
    if(el.dataset.selected!==selected)el.dataset.selected=selected;
    const state=candidate.selected?'selected':
      current.adapter?.authoredLayers&&current.selectedNodeRenderId&&candidate.node.state==='selected'?'default':candidate.node.state;
    if(el.dataset.state!==state)el.dataset.state=state;
    const isEmphasized=candidate.emphasized?'true':'false';
    if(el.dataset.emphasized!==isEmphasized)el.dataset.emphasized=isEmphasized;
    const relationEndpoint=String(candidate.relationEndpoint);
    if(el.dataset.relationEndpoint!==relationEndpoint)el.dataset.relationEndpoint=relationEndpoint;
    const editTopic=String(candidate.editingTopic);
    if(el.dataset.editTopic!==editTopic)el.dataset.editTopic=editTopic;
    const topic=candidate.node.topic;
    if(topic){
      const role=topic.parentRenderId?(topic.childCount?'branch':'leaf'):'root';
      if(el.dataset.topic!==role)el.dataset.topic=role;
    }else if(el.dataset.topic)delete el.dataset.topic;
    const fontSize=`${candidate.fontSize}px`;
    if(el.style.fontSize!==fontSize)el.style.fontSize=fontSize;
    const titleHeight=rows?Math.max(Math.ceil(candidate.fontSize*1.3*rows),strip?.height??0)+2*TITLE_PADDING_Y:candidate.titleHeight;
    const showDetail=rect.height>titleHeight&&candidate.detail;
    if(showDetail&&sub.textContent!==showDetail)sub.textContent=showDetail;
    const subDisplay=showDetail?'block':'none';
    if(sub.style.display!==subDisplay)sub.style.display=subDisplay;
    const zIndex=String(10+Math.round(candidate.priority));
    if(el.style.zIndex!==zIndex)el.style.zIndex=zIndex;
  };
}

export function hideUnusedTitles(elements:ReadonlyMap<string,LabelElement>,placedKeys:ReadonlySet<string>){
  // Hide labels that were filtered out this frame (faded layers, context suppression, overlap).
  for(const [key,element] of elements){
    if(placedKeys.has(key))continue;
    if(element.badge)element.badge.style.display='none';
    // A label can leave the viewport before its selection changes.
    if(element.el.style.display!=='none'){
      const data=element.el.dataset;
      data.selected=data.hovered=data.readingTrail=data.readingPrevious=data.readingRelated=data.readingNext=data.readingTarget='false';
      element.el.style.display='none';
      element.leader.style.display='none';
      element.el.dataset.visible='false';
      element.el.style.opacity='0';
    }
  }
}
