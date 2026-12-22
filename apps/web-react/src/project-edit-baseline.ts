import {sameOrderedJson, sameValue} from '../../../packages/workspace-commands/src/value-equality.js';
import {readExchange, type Workspace} from './workspace.js';
import type {RemoteProjectSnapshot} from './project-client.js';
import {
  checkAuthoredDisplay,
  inspectAuthoredLayerDepths,
  inspectAuthoredLayerSpaces,
} from '../../../packages/view-engine/src/index.js';
import {authoredLayerLayoutMode} from '../../../packages/view-engine/src/authored-layer-layout.js';
import type {AuthoredViewNodeDisplay} from '../../../packages/core-model/src/index.js';
import type {ProjectPositionOffsetIntent} from './project-edit-contracts';

// A changed collection needs a fresh graph. Structural sharing from a
// verified delta is a cheap filter only, never the equality proof.
export function graphCandidate(current: Workspace, base: RemoteProjectSnapshot, next: RemoteProjectSnapshot) {
  const a = base.workspace,
    b = next.workspace;
  return a.records === b.records && a.relations === b.relations && a.sources === b.sources && a.schema === b.schema
    ? current
    : undefined;
}

// This preflight reads only the existing projection and selected nodes. The
// authority repeats all planning and decides whether a direct edit is legal.
export function matchesPositionSnapshot(workspace: Workspace, snapshot: RemoteProjectSnapshot): boolean {
  return sameOrderedJson(readExchange(workspace.exchangeState), snapshot.workspace);
}
export function directPositionTargets(
  workspace: Workspace,
  intent: ProjectPositionOffsetIntent,
  allowFreeze = false,
): {id: string; position: {x: number; y: number}}[] | undefined {
  const {viewId, items, delta, groupId} = intent ?? {};
  if (
    typeof viewId !== 'string' ||
    !viewId.trim() ||
    !Array.isArray(items) ||
    !items.length ||
    (groupId !== undefined && (typeof groupId !== 'string' || !groupId.trim())) ||
    !delta ||
    !Number.isFinite(delta.x) ||
    !Number.isFinite(delta.y) ||
    (delta.x === 0 && delta.y === 0) ||
    !sameValue(delta, {x: delta.x, y: delta.y}) ||
    !sameValue(intent, {viewId, items, delta, ...(Object.hasOwn(intent, 'groupId') ? {groupId} : {})})
  )
    return;
  const view = readExchange(workspace.exchangeState).views.find((item) => item.id === viewId);
  if (!view || !checkAuthoredDisplay(view.authoredDisplay)) return;
  const config = view.authoredDisplay,
    spaces = inspectAuthoredLayerSpaces(config);
  if (spaces.issues.length || inspectAuthoredLayerDepths(config).issues.length) return;
  const needsFreeze = config.nodeDisplays.some((node) => !spaces.spaces.has(node.layerId));
  if (needsFreeze && (!allowFreeze || config.nodeDisplays.some((node) => !node.position))) return;
  const byId = new Map(config.nodeDisplays.map((node) => [node.id, node])),
    byLayer = new Map<string, AuthoredViewNodeDisplay[]>();
  for (const node of config.nodeDisplays) {
    const group = byLayer.get(node.layerId) ?? [];
    group.push(node);
    byLayer.set(node.layerId, group);
  }
  if (needsFreeze)
    for (const [id, nodes] of byLayer) {
      const layer = config.layers.find((item) => item.id === id);
      if (!layer || authoredLayerLayoutMode(layer, nodes) !== 'manual') return;
    }
  const selected = new Set<string>(),
    groups = new Map<string, {id: string; position: {x: number; y: number}}[]>();
  for (const item of items) {
    const node = byId.get(item?.node?.id),
      point = item?.position;
    if (
      !node ||
      selected.has(node.id) ||
      !sameValue(node, item.node) ||
      !point ||
      !Number.isFinite(point.x) ||
      !Number.isFinite(point.y) ||
      !sameValue(item, {node: item.node, position: point})
    )
      return;
    const x = point.x + delta.x,
      y = point.y + delta.y;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    selected.add(node.id);
    const group = groups.get(node.layerId) ?? [];
    group.push({id: node.id, position: {x, y}});
    groups.set(node.layerId, group);
  }
  for (const id of groups.keys()) {
    const layer = config.layers.find((item) => item.id === id);
    if (!layer || authoredLayerLayoutMode(layer, byLayer.get(id)) !== 'manual') return;
  }
  return [...groups.values()].flat();
}

// Comparing JSON never mutates the document. Keep this check synchronous:
// yielding between checking the write lock and reserving it allows two
// same-turn history commands to both submit the previous revision.
export function matchesSnapshot(workspace: Workspace, snapshot: RemoteProjectSnapshot): boolean {
  return sameValue(readExchange(workspace.exchangeState), snapshot.workspace);
}
