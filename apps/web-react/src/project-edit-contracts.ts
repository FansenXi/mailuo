import type {AuthoredLayerTransition} from '../../../packages/core-model/src/index.js';
import type {RecordCreationIntent} from './workspace.js';
import type {LiveStyleIntent} from '../../../packages/workspace-commands/src/live-style-intent.js';
import type {
  CitationPreservingCopyPlan,
  CitationPreservingCopyRequest,
} from '../../../packages/workspace-commands/src/copy-citation-transaction.js';
import type {NodeDisplayDeletionPreview} from '../../../packages/workspace-commands/src/node-display-deletion.js';
import type {
  NodeDeletionBatchPreview,
  NodeDeletionPreview,
  ParticipantImpact,
} from '../../../packages/workspace-commands/src/index.js';
import type {
  RecordEntity,
  RelationEntity,
  TypeDefinition,
  RelationTypeDefinition,
  FieldDefinition,
} from '../../../packages/core-model/src/index.js';
import type {RelationDeletionPreview} from '../../../packages/workspace-commands/src/relation-deletion.js';
import type {RecordFusionOperation, RecordFusionPreview} from '../../../packages/workspace-commands/src/record-fusion.js';
import type {ContextIntent} from '../../../packages/workspace-commands/src/context-intent-plan.js';
import type {ContextRestoreMappingGroup} from '../../../packages/workspace-commands/src/index.js';
import type {CanvasNodeCreationInput} from '../../../packages/workspace-commands/src/canvas-node-create.js';
import type {CanvasLinkIntent} from '../../../packages/workspace-commands/src/canvas-link.js';
import type {previewNodeDisplayMove, NodeDisplayMoveOp} from '../../../packages/view-engine/src/index.js';
import type {AuthoredDisplayConfig, AuthoredViewNodeDisplay} from '../../../packages/core-model/src/index.js';
import type {SchemaTypeRemovalPreview} from '../../../packages/workspace-commands/src/schema-type-removal.js';
import type {FieldLiteratureIntent} from '../../../packages/workspace-commands/src/source-authoring.js';

export type ProjectCopyPreview = Omit<CitationPreservingCopyPlan, 'baseline' | 'allocations' | 'request'> & {
  previewId: string;
  revision: number;
  requestId: string;
  request: CitationPreservingCopyRequest;
};
export type DeletionTicket = {previewId: string; revision: number; requestId: string; intent: {kind: string; request: unknown}};
export type ProjectDisplayDeletionPreview = Omit<NodeDisplayDeletionPreview, 'baseline' | 'operations' | 'intent'> &
  DeletionTicket;
export type ProjectRecordsDeletionPreview = Omit<NodeDeletionBatchPreview, 'baseline' | 'operation'> & DeletionTicket;
export type ProjectRecordDeletionPreview = Omit<NodeDeletionPreview, 'baseline' | 'operation'> & DeletionTicket;
export type ProjectRelationDeletionPreview = Omit<RelationDeletionPreview, 'baseline' | 'candidate' | 'changes' | 'operation'> &
  DeletionTicket;
export type ProjectParticipantPreview = {
  previewId: string;
  revision: number;
  requestId: string;
  intent: {draft: RelationEntity; choices: Record<string, string>};
  impacts: ParticipantImpact[];
  ready: boolean;
  resolveOnCommit?: true;
};
export type CanvasNodePlan = {
  revision: number;
  requestId: string;
  intent: {viewId: string; input: CanvasNodeCreationInput};
  record: RecordEntity;
  recordId: string;
  displayId: string;
  layerId: string;
  typeId: string;
};
export type ProjectCanvasNodePreview = CanvasNodePlan &
  ({previewId: string; direct?: false} | {direct: true; expectedWorkspaceSha256: string});
export type ProjectInitialLayer = {previewId: string; revision: number; config: AuthoredDisplayConfig};
export type LayerPlan = {
  revision: number;
  requestId: string;
  intent: {viewId: string; initialPreviewId?: string; groupId?: string; action: LayerEditorAction};
  requiresConfirmation: {id: string; name: string}[];
};
export type ReviewedLayerPlan = LayerPlan & {previewId: string; direct?: false};
export type ProjectLayerActionPreview = ReviewedLayerPlan | (LayerPlan & {direct: true});
export type RecordCreationPlan = {
  revision: number;
  requestId: string;
  intent: RecordCreationIntent;
  record: RecordEntity;
  typeId: string;
  layerId?: string;
};
export type ProjectRecordCreationPreview = RecordCreationPlan &
  ({previewId: string; direct?: false} | {direct: true; expectedWorkspaceSha256: string});
export type RecordCreationExpected = {record: RecordEntity; layerId?: string; displayId?: string};
export type ProjectRelationCreationIntent = {
  viewId: string;
  draft: RelationEntity;
  defaultType: boolean;
  layerId?: string;
  bindings: Record<string, string>;
  canvas?: {layerId: string; sourceRecordId: string; targetRecordId: string; sourceDisplayId: string; targetDisplayId: string};
};
export type ProjectRelationCreationPreview = {
  previewId: string;
  revision: number;
  requestId: string;
  intent: ProjectRelationCreationIntent;
  typeId: string;
  relation: RelationEntity;
};
export type ProjectPositionOffsetIntent = {
  viewId: string;
  items: {node: AuthoredViewNodeDisplay; position: {x: number; y: number}}[];
  delta: {x: number; y: number};
  groupId?: string;
};
export type ProjectPositionOffsetPreview = {
  revision: number;
  requestId: string;
  intent: ProjectPositionOffsetIntent;
  positions: {id: string; position: {x: number; y: number}}[];
  requiresConfirmation: {id: string; name: string}[];
  unchanged?: boolean;
} & ({previewId: string; direct?: false} | {direct: true; expectedWorkspaceSha256: string});
export type ProjectDisplayMovePreview = {
  previewId: string;
  revision: number;
  requestId: string;
  intent: {viewId: string; operation: NodeDisplayMoveOp};
  move: ReturnType<typeof previewNodeDisplayMove>;
  requiresConfirmation: {id: string; name: string}[];
  unchanged?: boolean;
};
export type ProjectLayerRemovalSummary = {
  nodes: number;
  relations: number;
  branches: number;
  transitions: number;
  affectedLayers: string[];
  removedStyleRules: number;
};
export type SchemaAuthoringIntent =
  | {mode: 'remove'; target: 'record' | 'relation'; id: string; expectedVersion: number}
  | {next: TypeDefinition; drop: string[]; defaults: Record<string, unknown>; disableReminder: boolean}
  | {mode: 'publish'; target: 'record' | 'relation'; value: TypeDefinition | RelationTypeDefinition | Omit<TypeDefinition, 'id'>};
export type ProjectSchemaMigrationPreview = {
  previewId: string;
  revision: number;
  requestId: string;
  intent: SchemaAuthoringIntent;
  typeId?: string;
  removal?: SchemaTypeRemovalPreview;
};
export type ProjectInstanceImportPreview = {
  previewId: string;
  revision: number;
  requestId: string;
  intent: {content: unknown};
  counts: {records: number; relations: number; sources: number};
};
export type FieldIntent = {
  groupId: string;
  edits: {
    kind: 'record' | 'relation' | 'source';
    id: string;
    field: string;
    op: 'set' | 'remove' | 'add-source' | 'remove-source';
    value?: unknown;
    typeId?: string;
    definition?: FieldDefinition;
  }[];
};
export type ProjectFieldIntentPreview = {previewId: string; revision: number; requestId: string; intent: FieldIntent};
export type SourceAuthoringIntent =
  | {kind: 'field-literature'; value: FieldLiteratureIntent}
  | {kind: 'source-import'; value: {jsonl: string}}
  | {kind: 'source-save'; value: {id?: string; title: string; locator: 'url' | 'uri' | 'archive_id'; location: string}};
export type SourceCreationRequest = {
  requestId: string;
  intent: {kind: 'source-save'; value: {title: string; locator: 'uri'; location: string}};
};
export type ProjectSourceAuthoringPreview = {
  previewId: string;
  revision: number;
  requestId: string;
  intent: SourceAuthoringIntent;
  summary: {sourceId?: string; created?: boolean; sourceIds: string[]; count?: number};
};
export type ProjectLiveStylePreview =
  | {unchanged: true; revision: number}
  | {unchanged: false; previewId: string; revision: number; requestId: string; intent: {style: LiveStyleIntent; groupId: string}};
export type ProjectCheckpointInfo = {id: string; name: string; revision: number; createdAt: string | null};
export type ProjectCheckpointPreview = {
  id: string;
  revision: number;
  snapshot: ProjectCheckpointInfo;
  changes: {
    resource: string;
    change: 'added' | 'removed' | 'changed';
    added?: string[];
    removed?: string[];
    updated?: string[];
    reordered?: boolean;
  }[];
};
export type ProjectContextPreview = {
  unchanged: boolean;
  revision: number;
  requestId: string;
  previewId?: string;
  intent?: {context: ContextIntent; groupId?: string; before?: unknown};
  summary:
    | {kind: 'save'; changed: boolean}
    | {
        kind: 'restore';
        canCommit: boolean;
        blockers: string[];
        mappingGroups: ContextRestoreMappingGroup[];
        previewSha256: string;
      }
    | {kind: 'pin'; before: unknown}
    | {kind: 'layout'; changed: boolean};
};
type CanvasLinkPlan = {revision: number; requiresDetails: false; intent: CanvasLinkIntent; requestId: string};
export type ProjectCanvasLinkPreview =
  | {revision: number; requiresDetails: true; roles: Record<string, string[]>}
  | (CanvasLinkPlan & ({previewId: string; direct?: false} | {direct: true; expectedWorkspaceSha256: string}));
export type RelationReferenceIntent = {
  viewId: string;
  relationId: string;
  layerId: string;
  bindings: Record<string, string>;
  canvas?: {sourceDisplayId: string; targetDisplayId: string};
};
export type ProjectRelationReferencePreview = {
  previewId: string;
  revision: number;
  requestId: string;
  intent: RelationReferenceIntent;
};
export type ProjectFusionPreview = Omit<RecordFusionPreview, 'baseline' | 'candidate' | 'changes'> & {
  previewId: string;
  revision: number;
  requestId: string;
  intent: RecordFusionOperation;
  appearance?: {shape?: string; fill?: string; stroke?: string};
};
export type ProjectChoice = Readonly<{
  generation: number;
  mutation: number;
  revision: number;
  draftRevision: number;
  cacheKey: string;
  sessionId?: string;
  workspaceId?: string;
}>;
export type LayerEditorAction =
  | {type: 'add-layer'; id: string; name: string; autoLayout: boolean}
  | {type: 'set-layout'; id: string; mode: 'auto' | 'manual'}
  | {type: 'visibility'; id: string; visible: boolean}
  | {type: 'rename-layer'; id: string; name: string}
  | {type: 'remove-layer'; id: string; expected: AuthoredDisplayConfig; revisionToken: string}
  | {type: 'add-node'; display: AuthoredViewNodeDisplay}
  | {type: 'remove-node'; id: string; entityId: string}
  | {type: 'add-relation'; display: AuthoredDisplayConfig['relationDisplays'][number]}
  | {type: 'remove-relation'; id: string; relationId: string}
  | {type: 'remove-branch'; displayId: string; branchId: string}
  | {type: 'transitions'; before: readonly AuthoredLayerTransition[]; after: readonly AuthoredLayerTransition[]};
