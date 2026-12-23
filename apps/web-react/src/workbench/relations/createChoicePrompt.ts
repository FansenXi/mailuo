import type {RelationEntity} from '../../../../../packages/core-model/src/index.js';
import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {readExchange, type Workspace} from '../../workspace';
import type {RelationChoiceState} from '../../useCanvasTools';
import {disambiguateOptions} from '../../ReferenceSelect';
import {referenceBindingsFor} from '../../relation-form-bindings';
import {relationDisplayBindings} from '../../../../../packages/view-engine/src/relation-display-bindings.js';
import {directPair, samePair} from '../../relation-semantic-form';
import type {SemanticLocation} from '../../semantic-visibility';
import {readAuthoredDisplay} from '../../../../../packages/view-engine/src/index.js';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';

type Inputs =
  Pick<WorkbenchState, 'session' | 'drafts' | 'layers' | 'relations'> &
  Pick<WorkspaceModel, 'tools' | 'history' | 'views'>;

export function createChoicePrompt({
  session: {cacheKeyRef, latestWorkspace, ws, projectReadOnly},
  drafts: {draftClock},
  layers: {authoringLayerRef, layerWorkspaceMode},
  relations: {relationDisplayChoices, setSemanticDraft},
  tools: {relationChoiceGeneration, setRelationChoice, relationChoice},
  history: {projectService, writingWorkspace},
  views: {authoredConfig, layerName},
}: Inputs) {
  async function offerRelationChoice(
    current: Workspace,
    layerId: string,
    candidates: RelationEntity[],
    detail: Pick<RelationChoiceState, 'canvas' | 'form'>,
    verified?: Readonly<Record<string, unknown>>,
  ) {
    const key = cacheKeyRef.current,
      draftRevision = draftClock.current,
      activeLayerId = authoringLayerRef.current,
      generation = relationChoiceGeneration.current,
      baseline = verified ?? (await projectService.verifiedSnapshot());
    if (
      latestWorkspace.current !== current ||
      key !== cacheKeyRef.current ||
      draftClock.current !== draftRevision ||
      (!detail.canvas && authoringLayerRef.current !== activeLayerId) ||
      relationChoiceGeneration.current !== generation ||
      writingWorkspace.current
    )
      throw Error('工作区或输入已变化，请重新操作。');
    const single = candidates.length === 1 ? candidates[0] : undefined;
    const bindings = single && detail.form ? referenceBindingsFor(detail.form.draft.roles, relationDisplayChoices, single.roles) : {};
    const choice: RelationChoiceState = {
      workspace: current,
      baseline,
      key,
      layerId,
      activeLayerId,
      draftRevision,
      generation,
      candidates: structuredClone(candidates),
      selected: single?.id ?? '',
      bindings,
      ...detail,
    };
    setRelationChoice(choice);
    const only = choice.candidates.length === 1 ? choice.candidates[0] : undefined;
    // An exact pair already present here has no second reference action.
    // Keep the submitted roles and fields in the one remaining decision.
    if (only && canExtendPair(choice, only) && matchingDisplays(choice, only).length === 1) editCandidate(choice, only, true);
  }
  function canExtendPair(choice: RelationChoiceState, candidate: RelationEntity) {
    return choice.form ? samePair(candidate, choice.form.draft) : !!directPair(candidate);
  }
  const directChoices = relationChoice?.candidates.filter((candidate) => canExtendPair(relationChoice, candidate)) ?? [];
  const choiceTarget = directChoices.find((candidate) => candidate.id === relationChoice?.selected);
  const choiceDisplays = choiceTarget
    ? (authoredConfig?.relationDisplays.filter(
        (display) => display.relationId === choiceTarget.id && display.layerId === relationChoice?.layerId,
      ) ?? [])
    : [];
  const alreadyShown = choiceDisplays.length > 0;
  const referenceCandidate = relationChoice?.candidates.find((candidate) => candidate.id === relationChoice.selected);
  const referenceBindings =
    relationChoice && referenceCandidate && authoredConfig
      ? relationDisplayBindings(authoredConfig, referenceCandidate, relationChoice)
      : [];
  const referenceUnready = referenceBindings.filter((binding) => !binding.nodeDisplayId);
  function relationLocations(relationId: string): SemanticLocation[] {
    const rows = (ws?.viewEditors ?? []).flatMap((editor) => {
      const config = readAuthoredDisplay(editor.view);
      if (!config) return [];
      const {layers, relationDisplays} = config;
      return relationDisplays
        .filter((item) => item.relationId === relationId)
        .map((display) => {
          const layer = layers.find((item) => item.id === display.layerId);
          return {
            id: JSON.stringify([editor.view.id, display.id]),
            viewId: editor.view.id,
            // The dialog outlives this read. Own only the matching appearance.
            display: structuredClone(display),
            label: `${editor.view.label || '未命名视图'} / ${layer?.name ?? '未命名图层'}`,
          };
        });
    });
    return disambiguateOptions(rows).map(({viewId, display, label}) => ({viewId, display, name: label}));
  }
  function matchingDisplays(choice: RelationChoiceState, relation: RelationEntity) {
    const canvas = choice.canvas;
    return (
      authoredConfig?.relationDisplays.filter(
        (display) =>
          display.relationId === relation.id &&
          display.layerId === choice.layerId &&
          (!canvas ||
            [canvas.sourceDisplayId, canvas.targetDisplayId].every((id) =>
              display.branches.some((branch) => branch.nodeDisplayId === id),
            )),
      ) ?? []
    );
  }
  function editCandidate(choice: RelationChoiceState, relation: RelationEntity, direct = false) {
    const canvas = choice.canvas;
    const source = canvas && authoredConfig?.nodeDisplays.find((node) => node.id === canvas.sourceDisplayId)?.entityId;
    const target = canvas && authoredConfig?.nodeDisplays.find((node) => node.id === canvas.targetDisplayId)?.entityId;
    const seed = choice.form?.draft;
    // Drawing implies a visible line at the picked endpoints. A form can
    // also add a judgment without drawing. Keep both intentions explicit.
    const offerReference =
      !direct &&
      authoredConfig &&
      !authoredConfig.relationDisplays.some((d) => d.layerId === choice.layerId && d.relationId === relation.id) &&
      relationDisplayBindings(authoredConfig, relation, choice).every((binding) => binding.nodeDisplayId);
    setSemanticDraft({
      workspace: choice.workspace,
      relation,
      choice,
      direct,
      reference: offerReference ? {layerName: layerName(choice.layerId), checked: !!canvas} : undefined,
      seed,
      pair: source && target ? [source, target] : seed && directPair(seed),
    });
  }
  async function checkRelationChoice(choice: RelationChoiceState) {
    const current = latestWorkspace.current;
    if (
      !current ||
      current !== choice.workspace ||
      cacheKeyRef.current !== choice.key ||
      draftClock.current !== choice.draftRevision ||
      (!choice.canvas && authoringLayerRef.current !== choice.activeLayerId) ||
      relationChoiceGeneration.current !== choice.generation ||
      projectReadOnly ||
      layerWorkspaceMode !== 'edit' ||
      !sameValue(readExchange(current.exchangeState), choice.baseline)
    )
      throw Error('工作区或候选关系已变化，请取消后重新选择；输入仍然保留。');
    if (
      latestWorkspace.current !== current ||
      draftClock.current !== choice.draftRevision ||
      (!choice.canvas && authoringLayerRef.current !== choice.activeLayerId) ||
      relationChoiceGeneration.current !== choice.generation ||
      cacheKeyRef.current !== choice.key
    )
      throw Error('工作区或输入已变化，请取消后重新选择；输入仍然保留。');
    return current;
  }

  return {
    offerRelationChoice, directChoices, choiceTarget, alreadyShown, referenceCandidate, referenceBindings,
    referenceUnready, relationLocations, matchingDisplays, editCandidate, checkRelationChoice
  };
}
