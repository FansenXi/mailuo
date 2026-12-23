import type {AuthoredDisplayLayout,Position} from '../../../packages/layout-engine/src/index.js';
import type {AuthoredLayoutTask} from '../../../packages/spatial-engine/src/authored-layout-task.js';
import {yieldCanvasTask} from './canvas-schedule.js';

type Placements=Pick<AuthoredDisplayLayout,'labelPlacements'|'edgeLabelPlacements'>;
export type LayoutBuffer={
  points:Float64Array<ArrayBuffer>;
  renderOrder:Uint32Array<ArrayBuffer>;
  placements:Placements;
};

// For the first full placement both peers already have the same task. The
// worker retains its maps for the next delta. Only fresh buffers move.
// Check key order and member identities before omitting any strings.
export function packLayout(task:AuthoredLayoutTask,layout:AuthoredDisplayLayout):LayoutBuffer|undefined{
  const {nodePositions,positionsByRenderId,hubMembers,...placements}=layout;
  const displays=task.config.nodeDisplays,nodes=task.graph.nodes;
  if(displays.length!==nodePositions.size||nodes.length!==positionsByRenderId.size)return;
  const points=new Float64Array((displays.length+nodes.length)*2);
  const renderOrder=new Uint32Array(nodes.length);
  let i=0;
  for(const [id,point] of nodePositions){
    if(displays[i]?.id!==id)return;
    points[2*i]=point.x;
    points[2*i+1]=point.y;
    i++;
  }
  // Render order can differ from both display and projection order.
  const ordinals=new Map<string,number>(),members=hubMembers.entries();
  for(let j=0;j<nodes.length;j++){
    const node=nodes[j]!;
    ordinals.set(node.renderId,j);
    if(node.kind==='aggregate'){
      const row=members.next().value;
      if(!row||row[0]!==node.renderId||row[1].length!==node.memberRenderIds.length)return;
      const sorted=[...node.memberRenderIds].sort();
      if(sorted.some((id,k)=>id!==row[1][k]))return;
    }
  }
  if(!members.next().done||ordinals.size!==nodes.length)return;
  for(const [id,point] of positionsByRenderId){
    const index=ordinals.get(id);
    if(index===undefined)return;
    renderOrder[i-displays.length]=index;
    points[2*i]=point.x;
    points[2*i+1]=point.y;
    i++;
  }
  return {points,renderOrder,placements};
}

export async function unpackLayout(task:AuthoredLayoutTask,buffer:LayoutBuffer):Promise<AuthoredDisplayLayout>{
  const {points,renderOrder,placements}=buffer;
  const displays=task.config.nodeDisplays,nodes=task.graph.nodes;
  if(points.length!==2*(displays.length+nodes.length)||renderOrder.length!==nodes.length)
    throw Error('排布坐标数量不匹配');
  const nodePositions=new Map<string,Position>(),positionsByRenderId=new Map<string,Position>();
  const hubMembers=new Map<string,readonly string[]>();
  let started=performance.now();
  for(let i=0;i<displays.length+nodes.length;i++){
    const point={x:points[2*i]!,y:points[2*i+1]!};
    if(i<displays.length)nodePositions.set(displays[i]!.id,point);
    else{
      const j=i-displays.length;
      const projected=nodes[renderOrder[j]!];
      if(!projected)throw Error('排布坐标序号无效');
      positionsByRenderId.set(projected.renderId,point);
      const node=nodes[j]!;
      if(node.kind==='aggregate')hubMembers.set(node.renderId,[...node.memberRenderIds].sort());
    }
    if((i&1023)===1023&&performance.now()-started>=5){
      await yieldCanvasTask();
      started=performance.now();
    }
  }
  if(positionsByRenderId.size!==nodes.length||nodePositions.size!==displays.length)
    throw Error('排布坐标重复');
  return {...placements,nodePositions,positionsByRenderId,hubMembers};
}
