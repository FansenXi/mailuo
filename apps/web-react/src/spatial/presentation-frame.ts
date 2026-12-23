import type {SpatialWorkspaceProps} from './contracts.js';

// The scene store has proved the old hit targets valid for this revision.
// A new record has no geometry on that frame. Keep its pending marker and
// the last coherent picture until layout catches up. An existing target,
// a new scope or an explicit change of focus always acts immediately.
export function presentationFrame(previous:SpatialWorkspaceProps|undefined,current:SpatialWorkspaceProps){
  if(!current.retainingFrame||current.projectionPending||!previous?.authoredRegistry||
    previous.viewScopeId!==current.viewScopeId||previous.focusLayerId!==current.focusLayerId||
    previous.authoredRegistry.projection!==current.authoredRegistry?.projection||
    current.readingContext||previous.readingContext||current.selectedRelationId||
    current.selectedNodeRenderId||(current.selectedNodeRenderIds?.size??0)>1||
    !current.selectedId||previous.records.has(current.selectedId)||!current.records.has(current.selectedId))return current;
  return previous;
}
