import {ReferenceSelect} from '../../ReferenceSelect';
import {fieldText, FieldInput} from '../../EditorFields';
import {isSubmitEnter} from '../../keyboard-submit';
import {batchDraftKey} from './batch-key';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {WorkspaceActions} from '../useWorkspaceActions';

type Inputs =
  Pick<WorkbenchState,
    'transitions' | 'session' | 'layers' | 'clipboard' | 'lineSelection' | 'searchForm' | 'selection' |
    'files' | 'relations' | 'live'
  > &
  Pick<WorkspaceModel, 'catalogLabels' | 'tools'> &
  Pick<EditOperations, 'batchEdit'> &
  Pick<WorkspaceActions, 'batchFields' | 'finder'>;

export function BatchFieldEditor({
  transitions: {mode},
  session: {projectReadOnly, ws, draftSession, currentSession, latestWorkspace},
  layers: {layerEditorOpen},
  clipboard: {copyPanelOpen},
  lineSelection: {relationLineChoices},
  searchForm: {
    reveal, search, searchBatchGroup, batchFieldKeys, currentSearch, setActiveBatch, setBatchFieldKeys,
    activeBatch, batchFieldRaw, setBatchFieldRaw
  },
  selection: {canvasSelection},
  files: {projectPreparing},
  relations: {participantReview},
  live: {invalidSearchBatchValues, livePending, liveQueue},
  catalogLabels: {selectedRecord, selectedRelation, referenceRecordNames, referencesFor},
  tools: {relationChoiceBusy},
  batchEdit: {queueSearchBatch, beginSearchBatch, finishSearchBatch},
  batchFields: {
    shownBatchOptions, selectedBatchOptions, batchCompatible, listBatch, batchMixed, invalidBatchValue,
    invalidListBatch, listSources, listSourceLabel, batchValues
  },
  finder: {visibleTypeName, visibleFieldName},
}: Inputs) {
  return (
    <>
      {selectedRecord &&
        mode === 'explore' &&
        !projectReadOnly &&
        !layerEditorOpen &&
        !copyPanelOpen &&
        !selectedRelation &&
        !relationLineChoices.length &&
        !reveal &&
        canvasSelection.length > 1 &&
        !!search.trim() &&
        !!shownBatchOptions.length && (
          <section
            className="dock-subsection search-batch-editor"
            aria-label="批量字段编辑"
            inert={projectPreparing || relationChoiceBusy || !!participantReview ? true : undefined}
            onKeyDownCapture={(event) => {
              const target = event.target;
              if (
                !ws ||
                !selectedBatchOptions.length ||
                !(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) ||
                target.id !== `field-${selectedBatchOptions[0]!.field.id}` ||
                !isSubmitEnter(event, !!searchBatchGroup.current?.composing, target instanceof HTMLTextAreaElement)
              )
                return;
              const input = invalidSearchBatchValues.receipt(batchDraftKey(draftSession, ws.view.id, selectedBatchOptions));
              if (input) {
                event.preventDefault();
                event.stopPropagation();
                queueSearchBatch(selectedBatchOptions, target.value, false, undefined, input);
              }
            }}
          >
            <h3>批量字段编辑</h3>
            <strong>选择要编辑的命中字段</strong>
            {shownBatchOptions.map((option) => (
              <label className="search-batch-choice" key={option.key}>
                <input
                  type="checkbox"
                  checked={batchFieldKeys.includes(option.key)}
                  onChange={(event) => {
                    const checked = event.target.checked,
                      session = draftSession,
                      query = search,
                      viewId = ws?.view.id;
                    const apply = () => {
                      if (session !== currentSession() || latestWorkspace.current?.view.id !== viewId || currentSearch.current !== query)
                        return;
                      setActiveBatch(undefined);
                      searchBatchGroup.current = undefined;
                      setBatchFieldKeys((previous) =>
                        checked ? [...new Set([...previous, option.key])] : previous.filter((key) => key !== option.key),
                      );
                    };
                    if (livePending) void liveQueue.current.then(apply);
                    else apply();
                  }}
                />
                {visibleTypeName(option.typeId)} · {visibleFieldName(option.typeId, option.field)} ·{' '}
                {option.recordIds.map((id) => referenceRecordNames.get(id) ?? '未命名对象').join('、')}
              </label>
            ))}
            {!!selectedBatchOptions.length && !batchCompatible && <p role="status">请选择数据类型相同的字段组。</p>}
            {batchCompatible && (
              <>
                <p>
                  {listBatch
                    ? '所选对象的来源：'
                    : batchMixed
                      ? '多个原值；输入后替换所选对象的值。'
                      : `将编辑 ${new Set(selectedBatchOptions.flatMap((option) => option.recordIds)).size} 个对象。`}
                </p>
                {invalidBatchValue !== undefined && <p role="status">保留了尚未生效的输入，请修改后重试。</p>}
                {listBatch ? (
                  invalidListBatch ? (
                    <p role="alert">来源列表格式无效，请先检查所选对象。</p>
                  ) : (
                    <>
                      <ul>
                        {[...listSources].map(([sourceId, affected]) => (
                          <li key={sourceId}>
                            {listSourceLabel(sourceId)} · {Array.from(affected).join('、')}{' '}
                            <button
                              type="button"
                              className="zoom-chip"
                              aria-label={`从选中对象移除${listSourceLabel(sourceId)}`}
                              onClick={() => queueSearchBatch(selectedBatchOptions, sourceId, true, {kind: 'remove', sourceId})}
                            >
                              移除
                            </button>
                          </li>
                        ))}
                      </ul>
                      <ReferenceSelect
                        label={`添加${visibleFieldName(selectedBatchOptions[0]!.typeId, selectedBatchOptions[0]!.field)}`}
                        value=""
                        options={referencesFor(selectedBatchOptions[0]!.field) ?? []}
                        placeholder="选择来源"
                        onChange={(sourceId) => {
                          if (sourceId) queueSearchBatch(selectedBatchOptions, sourceId, true, {kind: 'add', sourceId});
                        }}
                      />
                    </>
                  )
                ) : (
                  <FieldInput
                    field={{
                      ...selectedBatchOptions[0]!.field,
                      label: visibleFieldName(selectedBatchOptions[0]!.typeId, selectedBatchOptions[0]!.field),
                    }}
                    references={referencesFor(selectedBatchOptions[0]!.field)}
                    batch
                    live
                    mixed={!activeBatch && batchMixed}
                    value={
                      activeBatch
                        ? batchFieldRaw
                        : (invalidBatchValue ??
                          (batchMixed
                            ? selectedBatchOptions[0]!.field.dataType === 'source-reference-list'
                              ? '[]'
                              : ''
                            : fieldText(batchValues[0])))
                    }
                    onFocus={() => {
                      beginSearchBatch(selectedBatchOptions);
                      setBatchFieldRaw(invalidBatchValue ?? (batchMixed ? '' : fieldText(batchValues[0])));
                    }}
                    onBlur={() => {
                      const group = searchBatchGroup.current;
                      if (group) finishSearchBatch(group);
                    }}
                    onCompositionStart={() => {
                      if (searchBatchGroup.current) searchBatchGroup.current.composing = true;
                    }}
                    onCompositionEnd={(value) => {
                      if (searchBatchGroup.current) searchBatchGroup.current.composing = false;
                      queueSearchBatch(selectedBatchOptions, value);
                    }}
                    onChange={(value) =>
                      queueSearchBatch(
                        selectedBatchOptions,
                        value,
                        ['boolean', 'enum', 'record-reference', 'source-reference'].includes(selectedBatchOptions[0]!.field.dataType) ||
                          !!selectedBatchOptions[0]!.field.validation?.choices,
                      )
                    }
                  />
                )}
              </>
            )}
          </section>
        )}
    </>
  );
}
