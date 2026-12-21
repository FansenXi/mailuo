import {textMeasurement} from '../text-canvas.js';
import {TITLE_PADDING_X,TITLE_PADDING_Y,markerLabelGap} from './label-placement.js';
import {visualTokens} from '../visual-tokens.js';

export const MARGIN=8;
// Keep a whole CSS pixel inside the label culling boundary. Fractional
// viewports and projection rounding can land a marker just outside it.
export const EDIT_REVEAL_INSETS={peerInset:MARGIN+1,subjectInset:visualTokens.size.subjectRingPx+1};
export const OVERLAP_PADDING=3;
export const EDIT_TITLE_INSET=4;
export const EDIT_TOPIC_PX=13;
// A narrow but readable column at fit leaves three full glyphs beside
// the selection ring and the same margins used for label collisions.
export const EDIT_TOPIC_GUTTER=3*EDIT_TOPIC_PX+2*TITLE_PADDING_X+
  markerLabelGap(visualTokens.size.subjectRingPx)+EDIT_TITLE_INSET+OVERLAP_PADDING;

export function measureLabelWidth(element:{widths:Map<number,{text:string;width:number}>}|undefined,text:string,fontSize:number,maxWidth:number,weight=400):number{
  const key=fontSize*1000+weight;
  const cached=element?.widths.get(key);
  if(cached?.text===text)return Math.min(cached.width,maxWidth);
  let width=text.length*fontSize*.62;
  const context=textMeasurement();
  if(context){
    context.font=`${weight} ${fontSize}px ${visualTokens.typography.family}`;
    width=context.measureText(text).width;
  }
  width=Math.max(12,Math.ceil(width)+2*TITLE_PADDING_X+1);
  element?.widths.set(key,{text,width});
  return Math.min(width,maxWidth);
}

export const LABEL_MAX_WIDTH_PX=190;
export const READING_MAX_WIDTH_PX=300;

export function titleHeightFor(fontSize:number,fullWidth:number,titleWidth:number,wrapped:boolean){
  const rows=wrapped?Math.min(3,Math.ceil(fullWidth/Math.max(1,titleWidth-2*TITLE_PADDING_X-fontSize*2))):1;
  return Math.ceil(fontSize*1.3*rows)+2*TITLE_PADDING_Y;
}

/** The new display may not have a DOM label yet. Use the same selected-title
 * metrics as placement, without forcing a synchronous DOM measurement. */
export function selectedTitleMargin(label:string,root:boolean,width:number){
  const fontSize=root?17:15;
  const fullWidth=measureLabelWidth(undefined,label,fontSize,Infinity,600);
  const titleWidth=Math.min(fullWidth,READING_MAX_WIDTH_PX,Math.max(1,width-2*MARGIN));
  const height=titleHeightFor(fontSize,fullWidth,titleWidth,fullWidth>titleWidth);
  return {x:MARGIN+Math.ceil(titleWidth/2),y:MARGIN+markerLabelGap(10)+height};
}
