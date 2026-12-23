import {onCanvasFrame,type CanvasRef} from './spatial/canvas-frames';
import type {CanvasCreateDraft} from './CanvasCreationSession';

type Publication={renderId:string;finish:()=>void};

// Saving a node does not imply that its display is in the current frame.
// The submitted point follows actual camera frames until handoff. Each
// published marker keeps its own deadline, including when filtered out.
export function trackCreationMarker(el:HTMLElement,canvas:CanvasRef,draft:CanvasCreateDraft,publication?:Publication){
  // Enter removes the form and inserts a marker in the same commit. Reading
  // offsetParent/clientWidth here would make it lay out the entire workbench
  // before the next key. The anchor is already known, and the initial resize
  // notification clamps the label before the first paint.
  const host=el.closest('.canvas-frame'),label=el.firstElementChild;
  let width=0,labelWidth=0;
  let previous:CanvasCreateDraft['anchor']|undefined,previousWidth=0,previousLabel=0;
  let active=true;
  const observer=new ResizeObserver(()=>{
    if(!active)return;
    width=host?.clientWidth??0;
    const measured=label?.clientWidth;
    if(measured)labelWidth=measured;
    sync();
  });
  if(host)observer.observe(host);
  if(label)observer.observe(label);
  const unsubscribe=onCanvasFrame(canvas,sync);
  const expiry=publication?setTimeout(finish,2000):undefined;
  function stop(){
    active=false;
    unsubscribe();
    observer.disconnect();
    if(expiry!==undefined)clearTimeout(expiry);
  }
  function finish(){
    if(!active)return;
    stop();
    el.hidden=true;
    publication?.finish();
  }
  function sync(){
    if(!active)return;
    if(publication&&canvas.current?.hasDisplayFrame(publication.renderId)){finish();return;}
    const p=draft.project?draft.project():draft.anchor;
    if(el.hidden===!!p)el.hidden=!p;
    if(!p||previous?.x===p.x&&previous.y===p.y&&width===previousWidth&&labelWidth===previousLabel)return;
    const left=Math.max(4,Math.min(width-labelWidth-4,p.x-labelWidth/2));
    el.style.left=p.x+'px';el.style.top=p.y+'px';
    if(width&&labelWidth)el.style.setProperty('--label-offset',left-p.x+'px');
    el.toggleAttribute('data-below',p.y<42);
    previous=p;previousWidth=width;previousLabel=labelWidth;
  }
  // The first scene frame may have arrived before React mounted this marker.
  sync();
  return stop;
}
