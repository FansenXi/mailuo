import type {AuthoredViewNodeDisplay, RecordEntity} from '../../../../../packages/core-model/src/index.js';
import {readExchange} from '../../workspace';
import {getName} from '../../record-labels';
import {fusionRecordTypes, fusionRole} from '../../fusion-comparison';
import {readRecordSeparation} from '../../../../../packages/workspace-commands/src/record-separation.js';
import {buildAuthoredCanvasNodeStyles} from '../../authored-node-styles';
import {inspectAuthoredDisplay, type CanvasSelectionItem} from '../../../../../packages/view-engine/src/index.js';
import {buildFieldReferenceOptions} from './reference-options';
import type {WorkbenchState} from '../useWorkbenchState';

type Inputs =
  Pick<WorkbenchState, 'session' | 'catalog' | 'feedback' | 'fusion'>;

export function createCompare({
  session: {latestWorkspace, revisionClock},
  catalog: {editorData},
  feedback: {setNotice},
  fusion: {setFusionSelection},
}: Inputs) {
  function captureFusionSelection(items: CanvasSelectionItem[], session: string, viewId: string) {
    const current = latestWorkspace.current,
      inspected = current && inspectAuthoredDisplay(current.view);
    if (!current || current.view.id !== viewId || inspected?.status !== 'authored' || items.length !== 2) return false;
    const nodes = items.map((item) =>
      inspected.config.nodeDisplays.find((node) => node.id === item.nodeDisplayId && node.entityId === item.recordId),
    );
    const data = editorData(current),
      graph = data.snapshot;
    const records = items.map((item) => graph.records.get(item.recordId));
    if (
      new Set(items.map((item) => item.recordId)).size !== 2 ||
      nodes.some((node) => !node) ||
      records.some((record) => !record) ||
      nodes[0]!.layerId !== nodes[1]!.layerId
    )
      return false;
    const liveTypes = data.definitions.recordTypes;
    const refs = buildFieldReferenceOptions(current, data, inspected.config),
      recordNames = new Map(refs['record-reference'].map((option) => [option.id, option.label])),
      sourceNames = new Map(refs['source-reference'].map((option) => [option.id, option.label]));
    const prepared = buildAuthoredCanvasNodeStyles(current.view, graph, data.definitions, {
      recordName: (id) => recordNames.get(id) ?? '未命名对象',
      sourceName: (id) => sourceNames.get(id) ?? '找不到来源',
    });
    const appearances = new Map(
      items.map((item) => {
        const style = item.renderId && prepared?.styles.get(item.renderId);
        return [item.nodeDisplayId!, style ? {shape: style.shape, fill: style.fill, stroke: style.stroke} : {}];
      }),
    );
    let separated = false;
    try {
      separated = (
        readRecordSeparation(
          (readExchange(current.exchangeState) as Record<string, unknown> | undefined)?.mailuoRecordSeparation,
          new Set(graph.records.keys()),
        ) ?? []
      ).some((pair) => pair.includes(items[0]!.recordId) && pair.includes(items[1]!.recordId));
    } catch {
      setNotice('项目中的对象区分决定无法读取。');
      return false;
    }
    // The two candidates get distinct markers and their own layer and type in the comparison.
    // Keep the longer, disambiguated reference labels for all other participants.
    for (const record of records) if (record) recordNames.set(record.id, getName(record, current.presentation));
    const labelField = current.presentation.fieldRoles.label;
    setFusionSelection({
      session,
      viewId,
      revision: revisionClock.current,
      items: structuredClone(items),
      view: structuredClone(current.view),
      nodes: structuredClone(nodes) as [AuthoredViewNodeDisplay, AuthoredViewNodeDisplay],
      records: structuredClone(records) as [RecordEntity, RecordEntity],
      snapshot: structuredClone(graph),
      types: fusionRecordTypes(liveTypes, labelField),
      relationTypes: structuredClone(data.definitions.relationTypes),
      labelField,
      recordNames,
      sourceNames,
      relationNames: new Map(
        [...graph.relations.values()].map((relation) => [
          relation.id,
          typeof relation.fields.alias === 'string'
            ? relation.fields.alias
            : (data.relationTypes.get(relation.typeId)?.label ?? '未命名关系'),
        ]),
      ),
      roleNames: new Map(
        [...graph.relations.values()].flatMap((relation) => {
          const roles = data.relationTypes.get(relation.typeId)?.roles ?? {};
          return Object.keys(relation.roles).map((role) => [JSON.stringify([relation.id, role]), fusionRole(role, roles[role]?.label)]);
        }),
      ),
      viewNames: new Map(
        current.viewEditors.map((editor) => [editor.view.id, typeof editor.view.label === 'string' ? editor.view.label : '未命名视图']),
      ),
      appearances,
      separated,
      references: refs,
    });
    return true;
  }

  return {captureFusionSelection};
}

export type Compare = ReturnType<typeof createCompare>;
