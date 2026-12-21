import type {SinglePositionIntent} from './edit-request';
import type {LiveInputReceipt} from './live-input-coordinator';

/** A recovered receipt proves one revision. If an input still belongs to
 * that revision, adopting a later one could overwrite the author's draft.
 * Incomplete text is just as significant as a valid value here. */
export function recoveryScope(pending:readonly LiveInputReceipt[],ownsDraft:boolean,
  position?:Pick<SinglePositionIntent,'viewId'|'recordId'|'displayId'>){
  let record=false,relation=false,matchedPosition=false;
  for(const input of pending){
    const {kind,path}=input.target;
    if(kind==='record'||kind==='batch-field')record=true;
    if(kind==='relation')relation=true;
    if(kind==='position'){
      // A record-level position has no display. JSON encodes that array slot as null.
      const [view,id,slot,axis]=path,display=slot??undefined;
      if(path.length!==4||typeof view!=='string'||typeof id!=='string'||display!==undefined&&typeof display!=='string'||
        axis!=='x'&&axis!=='y')throw Error('节点位置草稿无法核对，请保留输入。');
      if(position&&position.viewId===view&&position.recordId===id&&position.displayId===display)matchedPosition=true;
    }
    if(kind==='layer'&&(typeof path[0]!=='string'||typeof path[1]!=='string'))
      throw Error('图层名称草稿无法核对，请保留输入。');
    if(kind==='style'||kind==='context-pin'){
      // Structured drafts have to survive replay intact. Do not parse raw
      // user field values here: they may still be mid-composition.
      if(typeof input.value!=='string'||!JSON.parse(input.value))throw Error('无法核对草稿，请保留输入。');
    }
  }
  if(position&&!matchedPosition)throw Error('节点位置草稿已变化，请保留当前输入。');
  return {protectRevision:ownsDraft||pending.length>0,record,relation};
}
