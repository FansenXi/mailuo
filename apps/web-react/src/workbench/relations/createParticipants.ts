import {roleLabel} from '../../../../../packages/presentation-engine/src/role-label.js';
import {getName} from '../../record-labels';
import type {CatalogLabels} from '../records/useCatalogLabels';
import type {Catalog} from '../project/useCatalogState';
import type {Feedback} from '../project/useFeedbackState';
import type {Session} from '../project/useSessionState';
import type {Relations} from './useRelationsState';
import type {Drafts} from '../drafts/useDraftsState';

type Inputs = {
  catalogLabels: CatalogLabels; catalog: Catalog; feedback: Feedback; session: Session; relations: Relations;
  drafts: Drafts;
};

export function createParticipants({
  catalogLabels: {relationDraftType},
  catalog: {snapshot},
  feedback: {setNotice},
  session: {ws},
  relations: {relRoles, setRelRoles, setRelationError, setRelationParticipantNotice},
  drafts: {markEditorDraft},
}: Inputs){
  function addRelationParticipant(role:string,id:string){
    const rule=relationDraftType?.roles[role];
    const record=snapshot?.records.get(id);
    if(!record||!rule){
      setNotice('请选择一个知识记录作为关系端点');
      return;
    }
    const label=getName(record,ws?.presentation)||id;
    if(rule.allowedTypes?.length&&!rule.allowedTypes.includes(record.typeId)){
      setNotice(`「${label}」的类型不符合「${roleLabel(role,rule.label)}」角色要求`);
      return;
    }
    const ids=relRoles[role]??[];
    if(ids.includes(id))return;
    if(rule.max!==undefined&&ids.length>=rule.max&&rule.max!==1){
      setNotice(`「${roleLabel(role,rule.label)}」角色最多可选 ${rule.max} 个记录`);
      return;
    }
    setRelRoles(previous=>({...previous,[role]:rule.max===1?[id]:[...ids,id]}));
    markEditorDraft();setRelationError('');setNotice('');
    setRelationParticipantNotice(`已为「${roleLabel(role,rule.label)}」选择「${label}」`);
  }

  return {addRelationParticipant};
}

export type Participants = ReturnType<typeof createParticipants>;
