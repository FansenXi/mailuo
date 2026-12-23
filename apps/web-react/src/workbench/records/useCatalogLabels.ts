import {evidenceStatusLabel} from '../../evidence-status';
import {useMemo,useRef,useLayoutEffect} from 'react';
import type {FieldDefinition, RelationTypeDefinition} from '../../../../../packages/core-model/src/index.js';
import {emptyFieldSources, readFieldSources} from '../../../../../packages/core-model/src/field-sources.js';
import {roleLabel} from '../../../../../packages/presentation-engine/src/role-label.js';
import {disambiguateOptions} from '../../ReferenceSelect';
import {recordHasReadableContent} from '../../RecordReading';
import {readWorkspaceCitations} from '../../citation-workspace';
import {getName} from '../../record-labels';
import {referenceIndex} from './reference-options';
import type {WorkbenchState} from '../useWorkbenchState';
import type {AuthoredScene} from '../canvas/useAuthoredScene';
import type {Views} from '../layers/useViews';

type Inputs =
  Pick<WorkbenchState, 'catalog' | 'session' | 'lineSelection' | 'selection' | 'records' | 'relations'> &
  {authoredScene: AuthoredScene; views: Views};

export function useCatalogLabels({
  catalog: {snapshot, panelData},
  session: {ws},
  lineSelection: {selectedRelationId},
  selection: {selected},
  records: {typeId, recordDraftTarget},
  relations: {relationType, editingRelation},
  authoredScene: {canvasSchema},
  views: {appearances, authoredConfig},
}: Inputs) {
  const workspaceCitations = useMemo(
    () => (snapshot ? readWorkspaceCitations(ws?.exchangeState, snapshot) : undefined),
    [ws?.exchangeState, snapshot],
  );
  const contentRecordIds = useMemo(() => {
    // The painter only asks about visible records. Hidden chapters never
    // need body parsing merely because another record was edited.
    const answers = new Map<string,boolean>();
    for (const citation of workspaceCitations?.evidence?.citations.values() ?? [])
      if (citation.target.kind === 'record') answers.set(citation.target.id,true);
    return {has(id:string) {
      const known=answers.get(id);
      if(known!==undefined)return known;
      const record=snapshot?.records.get(id);
      if(!ws||!record)return false;
      const roles=ws.presentation.fieldRoles;
      const readable=recordHasReadableContent(record,panelData?.recordTypes.get(record.typeId),roles.label,roles.date,
        undefined,{field:roles.evidenceStatus,label:evidenceStatusLabel(record.fields[roles.evidenceStatus],ws.presentation)});
      answers.set(id,readable);
      return readable;
    }};
  }, [snapshot, workspaceCitations, panelData, ws?.presentation]);
  const types = useMemo(() => canvasSchema?.recordTypes ?? [], [canvasSchema]);
  const relationTypes = useMemo(() => canvasSchema?.relationTypes ?? [], [canvasSchema]);
  const typeOptions = useMemo(
    () =>
      disambiguateOptions(
        types.map((type) => ({
          id: type.id,
          label: type.label ?? '未命名类型',
          context: type.fields
            .map((field) => field.label ?? field.id)
            .slice(0, 4)
            .join('、'),
        })),
      ),
    [types],
  );
  const relationTypeOptions = useMemo(
    () =>
      disambiguateOptions(
        relationTypes.map((type) => ({
          id: type.id,
          label: type.label ?? '未命名关系类型',
          context: Object.entries(type.roles)
            .map(([role, definition]) => roleLabel(role, definition.label))
            .slice(0, 4)
            .join('、'),
        })),
      ),
    [relationTypes],
  );
  const relationsList = useMemo(() => (snapshot ? [...snapshot.relations.values()] : []), [snapshot]);
  const relationTypeName = useMemo(
    () => (typeId: string) => relationTypes.find((type) => type.id === typeId)?.label ?? typeId,
    [relationTypes],
  );
  const canvasRoleName = useMemo(
    () => (relationId: string, role: string, semanticId?: string) => {
      const relation = snapshot?.relations.get(relationId);
      const typeId = relation?.mailuoSemantics?.items.find((item) => item.id === semanticId)?.relationTypeId ?? relation?.typeId;
      return roleLabel(role, relationTypes.find((type) => type.id === typeId)?.roles[role]?.label);
    },
    [snapshot, relationTypes],
  );
  const selectedRelation = snapshot?.relations.get(selectedRelationId);
  const selectedAppearances = appearances.get(selected) ?? 0;
  const selectedRecord = snapshot?.records.get(selected),
    selectedName = getName(selectedRecord, ws?.presentation),
    chosenType = types.find((x) => x.id === typeId),
    chosenRelation = relationTypes.find((x) => x.id === relationType);
  const defaultRelation: RelationTypeDefinition = {
    id: 'relation.default.pending',
    version: 1,
    label: '待分类关系',
    roles: {source: {min: 1, max: 1, label: '起点'}, target: {min: 1, max: 1, label: '终点'}},
    fields: [],
  };
  const relationDraftType = chosenRelation ?? (!relationType && !editingRelation ? defaultRelation : undefined);
  const priorReferences=useRef<ReturnType<typeof referenceIndex>>(undefined);
  const index=useMemo(()=>referenceIndex(ws,panelData,authoredConfig,priorReferences.current),[ws,panelData,authoredConfig]);
  useLayoutEffect(()=>{priorReferences.current=index;},[index]);
  const fieldReferences=index.options;
  const referenceRecordNames = useMemo(
    () => new Map(fieldReferences['record-reference'].map((option) => [option.id, option.label])),
    [fieldReferences['record-reference']],
  );
  const referenceSourceNames = useMemo(
    () => new Map(fieldReferences['source-reference'].map((option) => [option.id, option.label])),
    [fieldReferences['source-reference']],
  );
  function referencesFor(field: FieldDefinition) {
    if (field.dataType === 'source-reference-list') return fieldReferences['source-reference'];
    if (field.dataType === 'source-reference' || field.dataType === 'record-reference') return fieldReferences[field.dataType];
  }
  const empty = !!snapshot && !snapshot.records.size;
  const emptyTitle = snapshot?.sources.size ? '空白画布' : '空工作区';
  const firstNodeForm = empty && !types.length && !recordDraftTarget;
  const editedRecord = recordDraftTarget ? snapshot?.records.get(recordDraftTarget.record.id) : undefined;
  const literature = useMemo(
    () =>
      !chosenType || editedRecord?.mailuoFieldSources === undefined
        ? emptyFieldSources()
        : readFieldSources(editedRecord.mailuoFieldSources, chosenType.fields),
    [editedRecord, chosenType],
  );

  return {
    workspaceCitations, contentRecordIds, types, relationTypes, typeOptions, relationTypeOptions,
    relationsList, relationTypeName, canvasRoleName, selectedRelation, selectedAppearances, selectedRecord,
    selectedName, chosenType, chosenRelation, relationDraftType, fieldReferences, referenceRecordNames,
    referenceSourceNames, referencesFor, empty, emptyTitle, firstNodeForm, editedRecord, literature
  };
}

export type CatalogLabels = ReturnType<typeof useCatalogLabels>;
