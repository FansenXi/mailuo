import type {RelationEntity} from '../../../../../packages/core-model/src/index.js';
import {roleLabel} from '../../../../../packages/presentation-engine/src/role-label.js';
import {directPair} from '../../relation-semantic-form';
import {SemanticDetails, collectRelationEvidence} from '../../RelationDetails';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {ConnectionStyle} from '../layers/useConnectionStyle';
import type {ReadingActions} from '../reading/useReadingActions';
import type {ContextNavigation} from '../context/useContextNavigation';
import type {RelationEditor} from './createRelationEditor';

type Inputs =
  Pick<WorkbenchState,
    'transitions' | 'layers' | 'session' | 'catalog' | 'searchForm' | 'styles' | 'relations' | 'reader'
  > &
  Pick<WorkspaceModel, 'catalogLabels' | 'travel' | 'views'> &
  Pick<EditOperations, 'modeSwitch'> &
  {
    connectionStyle: ConnectionStyle; readingActions: ReadingActions; contextNavigation: ContextNavigation;
    relationEditor: RelationEditor;
  };

export function createLineDetails({
  transitions: {mode},
  layers: {layerEditorOpen, layerWorkspaceMode},
  session: {ws, projectReadOnly},
  catalog: {snapshot},
  searchForm: {reveal},
  styles: {stylePanelOpen, nodeStyleOpen},
  relations: {savingRelation, setSemanticDraft},
  reader: {previewReading},
  catalogLabels: {
    selectedRelation, workspaceCitations, referenceRecordNames, referenceSourceNames, relationTypes,
    canvasRoleName
  },
  travel: {canTravelLayer},
  views: {layerName},
  modeSwitch: {changeMode},
  connectionStyle: {pinned, onCanvas, readingRelation, transferReadingRelation, readingCaption},
  readingActions: {readParticipant},
  contextNavigation: {focusContextRecord},
  relationEditor: {showRelation},
}: Inputs) {
  const semanticInspector =
    mode === 'explore' && !layerEditorOpen && selectedRelation?.mailuoSemantics?.items.length && directPair(selectedRelation);
  // The relation chooser and quote composer must agree on sources across
  // every assertion, including sources linked through research contexts.
  function candidateMeanings(candidate: RelationEntity, includeName = true) {
    const {rows, evidence} = relationEvidenceSummary(candidate);
    for (const citation of workspaceCitations?.evidence?.citations.values() ?? [])
      if (citation.target.kind === 'relation' && citation.target.id === candidate.id) evidence.sourceIds.add(citation.locator.sourceId);
    return (
      <>
        {rows.map(({relation, type: rowType}, index) => (
          <div className="candidate-meaning" key={index}>
            {(includeName || rows.length > 1) && <strong>{rowType?.label ?? '未命名关系类型'}</strong>}
            <p>
              {Object.entries(relation.roles)
                .filter(([, ids]) => ids.length)
                .map(
                  ([role, ids]) =>
                    `${roleLabel(role, rowType?.roles[role]?.label)} ${ids.map((id) => referenceRecordNames.get(id) ?? '找不到原记录').join('、')}`,
                )
                .join('　')}
            </p>
            {typeof relation.fields.description === 'string' && relation.fields.description && <p>{relation.fields.description}</p>}
          </div>
        ))}
        {!!evidence.sourceIds.size && (
          <p>来源：{[...evidence.sourceIds].map((id) => referenceSourceNames.get(id) ?? '找不到原来源').join('、')}</p>
        )}
      </>
    );
  }
  function relationEvidenceSummary(candidate: RelationEntity) {
    const type = relationTypes.find((item) => item.id === candidate.typeId);
    const meanings = candidate.mailuoSemantics?.items;
    const rows = meanings?.length
      ? meanings.map((item) => ({
          relation: {
            id: candidate.id,
            typeId: item.relationTypeId,
            schemaVersion: item.schemaVersion,
            fields: item.fields,
            roles: item.roles,
          },
          type: relationTypes.find((def) => def.id === item.relationTypeId),
          sources: item.sourceIds ?? [],
        }))
      : [{relation: candidate, type, sources: []}];
    const evidence = collectRelationEvidence(candidate, type, ws?.contexts ?? []);
    for (const row of rows) {
      for (const id of row.sources) evidence.sourceIds.add(id);
      for (const id of collectRelationEvidence(row.relation, row.type, []).sourceIds) evidence.sourceIds.add(id);
    }
    return {type, rows, evidence};
  }
  function relationDetails(owner: RelationEntity, editHost?: HTMLSpanElement | null) {
    if (!ws || !snapshot) return null;
    const canEdit = !projectReadOnly && !reveal && layerWorkspaceMode === 'edit' && !stylePanelOpen && !nodeStyleOpen && !savingRelation;
    const local = mode === 'explore' && owner === selectedRelation;
    const visible = local && !canEdit ? pinned : undefined;
    if (visible && !onCanvas) return <p role="status">找不到这处连线选定的判断。</p>;
    const relation = visible && onCanvas ? onCanvas : owner;
    const citations = [...(workspaceCitations?.evidence?.citations.values() ?? [])].flatMap((c) =>
      c.target.kind === 'relation' &&
      c.target.id === relation.id &&
      (!visible || !('semanticId' in c.target) || typeof c.target.semanticId !== 'string' || visible.includes(c.target.semanticId))
        ? [
            {
              sourceId: c.locator.sourceId,
              semanticId: 'semanticId' in c.target && typeof c.target.semanticId === 'string' ? c.target.semanticId : undefined,
            },
          ]
        : [],
    );
    const transfer =
      readingRelation && local && canTravelLayer('relation') && !projectReadOnly ? (
        <button
          type="button"
          className="zoom-chip"
          title={'在「' + layerName(readingRelation.layerId) + '」编辑关系'}
          onClick={() => transferReadingRelation(readingRelation)}
        >
          转到编辑
        </button>
      ) : undefined;
    return (
      <SemanticDetails
        pinned={local && canEdit ? pinned : undefined}
        headerAction={transfer}
        displayTitle={local ? readingCaption : undefined}
        editHost={editHost}
        key={'semantics:' + relation.id}
        relation={relation}
        type={relationTypes.find((type) => type.id === relation.typeId)}
        types={relationTypes}
        snapshot={snapshot}
        contexts={ws.contexts ?? []}
        presentation={ws.presentation}
        citations={citations}
        citationsReliable={!!workspaceCitations?.evidence && !workspaceCitations?.error}
        recordName={(id) => referenceRecordNames.get(id) ?? '找不到原记录'}
        sourceName={(id) => referenceSourceNames.get(id) ?? '找不到原来源'}
        roleName={(role) => canvasRoleName(relation.id, role)}
        onFocus={previewReading ? readParticipant : focusContextRecord}
        edit={canEdit ? (draft) => setSemanticDraft({...draft, workspace: ws}) : undefined}
        onEdit={
          canEdit
            ? () => {
                showRelation(relation.id);
                changeMode('relation');
              }
            : undefined
        }
      />
    );
  }

  return {semanticInspector, candidateMeanings, relationEvidenceSummary, relationDetails};
}
