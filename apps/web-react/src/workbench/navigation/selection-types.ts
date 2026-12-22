import type {AuthoredViewNodeDisplay} from '../../../../../packages/core-model/src/index.js';

// Selecting another project resource can replace an unapplied draft even
// when both resources use the same editor. Keep that intent through retries.
export type PreviewRelationTarget = {relationId: string; renderId: string; layerId: string};
export type PreviewEditTarget = {node: AuthoredViewNodeDisplay} | PreviewRelationTarget;
export type ModeContinuation = (() => void) | {select: () => void};
export type Mode = 'explore' | 'record' | 'relation' | 'schema' | 'source' | 'context' | 'position';
export type SelectionProgress = {
  discardPosition?: boolean;
  afterLive?: boolean;
  discardLiterature?: boolean;
};
export type SelectOptions = SelectionProgress & {
  fromSearch?: boolean;
  pick?: 'select' | 'center';
};
export type LayerEditorIntent = {focusName?: boolean; recordId?: string; focusReference?: 'record' | 'relation'};
