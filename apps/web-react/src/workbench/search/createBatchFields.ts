import type {SearchBatchOption} from '../../edit-request';
import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {batchDraftKey} from './batch-key';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {Finder} from './useFinder';

type Inputs =
  Pick<WorkbenchState, 'selection' | 'searchForm' | 'catalog' | 'session' | 'live'> &
  Pick<WorkspaceModel, 'catalogLabels'> &
  {finder: Finder};

export function createBatchFields({
  selection: {canvasSelection},
  searchForm: {searchPicked, activeBatch, batchFieldKeys},
  catalog: {snapshot},
  session: {ws, draftSession},
  live: {invalidSearchBatchValues},
  catalogLabels: {referenceRecordNames, referenceSourceNames},
  finder: {searchFieldHits, visibleTypeName, visibleFieldName},
}: Inputs) {
  const batchOptions: SearchBatchOption[] = [];
  const pickedIds = new Set(
    canvasSelection.filter((item) => item.renderId && searchPicked.includes(item.renderId)).map((item) => item.recordId),
  );
  for (const id of pickedIds)
    for (const hit of searchFieldHits.get(id) ?? []) {
      const key = JSON.stringify([hit.typeId, hit.field.id]),
        existing = batchOptions.find((option) => option.key === key);
      if (existing) existing.recordIds.push(id);
      else batchOptions.push({key, typeId: hit.typeId, field: hit.field, recordIds: [id]});
    }
  const selectedBatchOptions = activeBatch?.options ?? batchOptions.filter((option) => batchFieldKeys.includes(option.key));
  const shownBatchOptions = activeBatch
    ? [...batchOptions, ...activeBatch.options.filter((option) => !batchOptions.some((item) => item.key === option.key))]
    : batchOptions;
  const batchCompatible =
    selectedBatchOptions.length > 0 &&
    selectedBatchOptions.every((option) => option.field.dataType === selectedBatchOptions[0]!.field.dataType);
  const batchValues = selectedBatchOptions.flatMap((option) =>
    option.recordIds.map((id) => snapshot?.records.get(id)?.fields[option.field.id]),
  );
  const batchMixed = batchValues.length > 1 && batchValues.some((value) => !sameValue(value, batchValues[0]));
  const invalidBatchValue =
    ws && selectedBatchOptions.length
      ? invalidSearchBatchValues.get(batchDraftKey(draftSession, ws.view.id, selectedBatchOptions))
      : undefined;
  const listBatch = batchCompatible && selectedBatchOptions[0]?.field.dataType === 'source-reference-list';
  const invalidListBatch =
    listBatch &&
    batchValues.some((value) => value != null && (!Array.isArray(value) || value.some((id) => typeof id !== 'string' || !id.trim())));
  const listSources = new Map<string, Set<string>>();
  if (listBatch && !invalidListBatch)
    for (const option of selectedBatchOptions)
      for (const id of option.recordIds) {
        const record = snapshot?.records.get(id),
          value = record?.fields[option.field.id];
        if (Array.isArray(value))
          for (const sourceId of value) {
            const affected = listSources.get(sourceId) ?? new Set<string>();
            const name = referenceRecordNames.get(id) ?? '未命名对象';
            affected.add(
              selectedBatchOptions.length > 1
                ? `${name}（${visibleTypeName(option.typeId)} · ${visibleFieldName(option.typeId, option.field)}）`
                : name,
            );
            listSources.set(sourceId, affected);
          }
      }
  const missingListSources = [...listSources.keys()].filter((id) => !referenceSourceNames.has(id));
  const listSourceLabel = (id: string) =>
    referenceSourceNames.get(id) ??
    (missingListSources.length > 1 ? `找不到原来源（第 ${missingListSources.indexOf(id) + 1} 项）` : '找不到原来源');

  return {
    selectedBatchOptions, shownBatchOptions, batchCompatible, batchValues, batchMixed, invalidBatchValue,
    listBatch, invalidListBatch, listSources, listSourceLabel
  };
}
