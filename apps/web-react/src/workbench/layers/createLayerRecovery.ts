import type {LiveInputReceipt} from '../../live-input-coordinator';
import type {LiveStyleAnchor, LiveStyleOperation} from '../../../../../packages/workspace-commands/src/live-style-intent.js';
import {inspectAuthoredDisplay} from '../../../../../packages/view-engine/src/index.js';
import {relationDisplayRenderId} from '../../preview-reading';
import type {WorkbenchState} from '../useWorkbenchState';
import type {Workspace} from '../../workspace';

type Inputs = Pick<WorkbenchState, 'feedback' | 'selection' | 'layers' | 'styles' | 'transitions' | 'viewport' | 'lineSelection'>;

export function createLayerRecovery({
  feedback: {setNotice},
  selection: {replaceSelection, selected},
  layers: {layerUntrackedDraft, setLayerEditor, setFocusContextRenderIds, setAuthoringLayerId},
  styles: {nodeHistoryDraft, edgeHistoryDraft, setStylePanelOpen, setNodeStyleOpen, setRequestedStyle},
  transitions: {setMode},
  viewport: {latestNodeDisplay},
  lineSelection: {latestLine, setRelationSelection},
}: Inputs) {
  function open(ws: Workspace, input: LiveInputReceipt) {
    const viewId = ws.view.id;
    if (input.target.kind === 'layer') {
      const layerId = input.target.path[1],
        config = inspectAuthoredDisplay(ws.view);
      if (
        typeof layerId !== 'string' ||
        config.status !== 'authored' ||
        !config.config.layers.some((item) => item.id === layerId)
      ) {
        setNotice('原图层已不存在，请保留输入。');
        return;
      }
      setFocusContextRenderIds(undefined);
      setAuthoringLayerId(layerId);
      setMode('explore');
      setLayerEditor({});
      return;
    }
    try {
      const {anchor, operation} = JSON.parse(String(input.value)) as {anchor: LiveStyleAnchor; operation: LiveStyleOperation},
        display = inspectAuthoredDisplay(ws.view);
      if (display.status !== 'authored') throw Error('原视图显示已变化。');
      const target =
        operation.type === 'view.style.rule.set' || operation.type === 'view.style.rule.remove'
          ? {scope: 'rule' as const, ruleId: operation.ruleId}
          : operation.target;
      if (anchor.kind === 'node') {
        const node = display.config.nodeDisplays.find((value) => value.id === anchor.nodeDisplayId);
        if (!node) throw Error('原节点显示已不存在。');
        if (target.scope !== 'view' && target.scope !== 'layer' && target.scope !== 'rule' && target.scope !== 'node-display')
          throw Error('原节点样式范围已变化。');
        const renderId = JSON.stringify(['node-display', viewId, node.id]),
          selection = [{recordId: node.entityId, nodeDisplayId: node.id, renderId}];
        replaceSelection(selection);
        latestNodeDisplay.current = node.id;
        setRequestedStyle({kind: 'node', scope: target.scope, ruleId: target.ruleId, nonce: crypto.randomUUID()});
        setNodeStyleOpen(true);
        setMode('explore');
      } else {
        const line = display.config.relationDisplays.find((value) => value.id === anchor.displayId);
        if (!line || (anchor.branchId && !line.branches.some((value) => value.id === anchor.branchId)))
          throw Error('原关系显示或分支已不存在。');
        if (target.scope === 'node-display') throw Error('原关系样式范围已变化。');
        latestLine.current = {displayId: line.id, branchId: anchor.branchId};
        const renderId = anchor.branchId
          ? JSON.stringify(['relation-branch', viewId, line.id, anchor.branchId])
          : relationDisplayRenderId(viewId, line.id);
        setRelationSelection({id: line.relationId, renderId, subject: selected});
        setRequestedStyle({kind: 'edge', scope: target.scope, ruleId: target.ruleId, nonce: crypto.randomUUID()});
        setStylePanelOpen(true);
        setMode('explore');
      }
    } catch (error) {
      setNotice(`${error instanceof Error ? error.message : String(error)} 请保留输入。`);
    }
  }
  function close() {
    setLayerEditor(undefined);
    setStylePanelOpen(false);
    setNodeStyleOpen(false);
  }
  return {open, close, hasUntrackedDraft: layerUntrackedDraft || nodeHistoryDraft || edgeHistoryDraft};
}

export type LayerRecovery = ReturnType<typeof createLayerRecovery>;
