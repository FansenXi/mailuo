import {useMemo} from 'react';
import type {ProjectedAuthoredBranch} from '../../../../../packages/core-model/src/index.js';
import {disambiguateOptions, type ReferenceOption} from '../../ReferenceSelect';
import {directPair, participantNames} from '../../relation-semantic-form';
import {relationAtDisplay} from '../../semantic-visibility';
import {referenceText} from '../../record-labels';
import type {VisibleRelationChoice} from '../../VisibleRelationFinder';
import {relationDisplayRenderId} from '../../preview-reading';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';

type Inputs =
  Pick<WorkbenchState, 'catalog' | 'lineSelection' | 'viewport' | 'session' | 'reader'> &
  Pick<WorkspaceModel, 'catalogLabels' | 'views' | 'scene' | 'authoredScene'> &
  Pick<EditOperations, 'inspectLine'>;

export function useLineOptions({
  catalog: {snapshot},
  lineSelection: {relationLineChoices},
  viewport: {spatialControls},
  session: {ws},
  reader: {previewReading},
  catalogLabels: {canvasRoleName, relationsList, referenceRecordNames, relationTypes},
  views: {layerName, authoredConfig},
  scene: {projection},
  authoredScene: {authoredCanvas},
  inspectLine: {relationName, authoredBranchFor, chooseByDisplay, isGrouped},
}: Inputs) {
  function nameOfRole(relationId: string, role: string) {
    return canvasRoleName(relationId, role);
  }
  // Most canvas edits never open a relation list. Build its labels only on
  // demand and share the same disambiguation with fields and project resources.
  const relationReferences = useMemo(() => {
    let options: ReferenceOption[] | undefined;
    return () =>
      (options ??= disambiguateOptions(
        relationsList.map((relation) => ({
          id: relation.id,
          label: [relationName(relation.id), participantNames(relation, (id) => referenceRecordNames.get(id) ?? '未命名记录')]
            .filter(Boolean)
            .join(' · '),
          context: referenceText(relation.fields.description),
        })),
      ));
  }, [relationsList, referenceRecordNames, snapshot, relationTypes]);
  const relationChoices = relationLineChoices.map((line) => {
    const branch = authoredBranchFor(line.renderId);
    const relation = relationName(line.relationId, branch?.visibleSemanticIds);
    const label = branch
      ? [
          relation,
          layerName(branch.layerId),
          ...(chooseByDisplay(line.relationId) ? [] : [nameOfRole(line.relationId, branch.role)]),
        ].join(' · ')
      : relation;
    return {
      id: line.renderId,
      line,
      branch,
      label,
      context: branch
        ? referenceRecordNames.get(branch.participantId)
        : relationReferences().find((option) => option.id === line.relationId)?.label,
    };
  });
  const describedChoices = disambiguateOptions(relationChoices);
  function visibleRelationChoices(): VisibleRelationChoice[] {
    const result = new Map<string, VisibleRelationChoice>();
    const details = new Map(relationReferences().map((item) => [item.id, item.label]));
    const authoredBranches = new Map(
      (projection?.edges ?? []).flatMap((edge) => ('branchId' in edge ? [[edge.renderId, edge as ProjectedAuthoredBranch]] : [])),
    );
    const shown = spatialControls.current?.listVisibleRelations();
    for (const edge of shown ?? []) {
      const entity = snapshot?.relations.get(edge.relationId);
      if (!entity) continue;
      const branch = authoredBranches.get(edge.renderId);
      // Readers open the whole occurrence; only editing needs a result
      // for each independently editable branch of a multi-party relation.
      const whole =
        ws && branch && (previewReading || (!branch.partial && directPair(entity)))
          ? relationDisplayRenderId(ws.view.id, branch.displayId)
          : undefined;
      const grouped = branch && (whole || isGrouped(edge.relationId));
      const id = grouped ? JSON.stringify([edge.relationId, branch.displayId]) : (branch?.renderId ?? edge.relationId);
      const role = branch && canvasRoleName(edge.relationId, branch.role, branch.semanticId);
      const existing = result.get(id);
      if (existing) {
        if (role) existing.searchTerms += ' ' + role;
        continue;
      }
      const relation = relationName(edge.relationId, branch?.visibleSemanticIds);
      const local = branch?.visibleSemanticIds && relationAtDisplay(entity, branch.visibleSemanticIds);
      const description = local
        ? [relation, participantNames(local, (id) => referenceRecordNames.get(id) ?? '未命名记录')].join(' · ')
        : branch?.visibleSemanticIds
          ? relation
          : details.get(edge.relationId);
      const label = branch
        ? [
            grouped ? description : relation,
            branch.partial ? '部分关系' : undefined,
            layerName(branch.layerId),
            ...(grouped ? [] : [nameOfRole(edge.relationId, branch.role), referenceRecordNames.get(branch.participantId)]),
          ]
            .filter(Boolean)
            .join(' · ')
        : (details.get(edge.relationId) ?? relation);
      result.set(id, {
        id,
        label,
        relationId: edge.relationId,
        renderId: whole ?? branch?.renderId,
        searchTerms: [label, description, role].filter(Boolean).join(' '),
      });
    }
    if (!previewReading && ws && authoredConfig && authoredCanvas.scene) {
      const visibleLayers = new Set(
        authoredCanvas.scene.projection.layers.filter((layer) => layer.weightTarget > 0).map((layer) => layer.id),
      );
      const represented = new Set(
        (shown ?? []).flatMap((edge) => {
          const branch = authoredBranches.get(edge.renderId);
          return branch ? [branch.displayId] : [];
        }),
      );
      for (const display of authoredConfig.relationDisplays) {
        if (!visibleLayers.has(display.layerId) || represented.has(display.id) || !snapshot?.relations.has(display.relationId)) continue;
        const entity = snapshot.relations.get(display.relationId)!,
          hasParticipants = Object.values(entity.roles).some((ids) => ids.length > 0);
        const id = relationDisplayRenderId(ws.view.id, display.id),
          relation = relationName(display.relationId, display.mailuoVisibleSemanticIds);
        const label = [relation, hasParticipants ? '部分关系' : '无参与者', layerName(display.layerId), '无可见分支'].join(' · ');
        result.set(id, {
          id,
          label,
          relationId: display.relationId,
          renderId: id,
          searchTerms: [label, display.mailuoVisibleSemanticIds ? undefined : details.get(display.relationId)].filter(Boolean).join(' '),
        });
      }
    }
    return disambiguateOptions([...result.values()]);
  }

  return {nameOfRole, relationReferences, describedChoices, visibleRelationChoices};
}

export type LineOptions = ReturnType<typeof useLineOptions>;
