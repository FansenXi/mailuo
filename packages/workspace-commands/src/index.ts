// Public entry point. Implementations import the owning module directly.
export {
  workspaceCommandContractVersion,workspaceCommandRegistry,workspaceV2CommandRegistry,workspaceV3CommandRegistry,
  parseGraphOperations,executeGraphBatch,executeViewBatch,applyViewStyleOperation,
  applyViewNodeRuleOperation,previewNodeDeletion,stageNodeDeletion,
  assertPreservableJson,previewNodeDeletionV2,stageNodeDeletionV2,previewNodeDeletionV3,
  stageNodeDeletionV3,previewNodeDeletionBatchV3,stageNodeDeletionBatchV3,updatePendingRelationV3,
  prepareWorkspaceBatchV3,undoNodeDeletion,redoNodeDeletion,prepareWorkspaceBatch
} from './workspace-operations.js';
export type {
  GraphOperation,GraphDeletion,GraphKind,GraphValue,
  PresentValue,GraphChange,ViewChange,ContextChange,
  CitationDeletionChange,SeparationDeletionChange,WorkspaceChange,ViewEditOperation,
  ViewStyleSetOperation,ViewStyleClearOperation,ViewNodeRuleSetOperation,ViewNodeRuleRemoveOperation,
  ContextUpsertOperation,PendingRelationUpdateOperation,NodeDeletionBatchOperation,WorkspaceOperation,
  WorkspaceViewEditMoveNode,WorkspaceViewEditMoveOperation,WorkspaceViewEditPreview,PreparedWorkspace,
  NodeDeletionHistory,NodeDeletionBatchPreview
} from './workspace-operations.js';
export {prepareVersionedWorkspaceBatch} from './versioned-batch.js';
export {prepareContextCommit,type PreparedContextCommit} from './context-commit.js';
export {prepareBranchTransfer,type BranchTransfer,type BranchTransferData} from './branch-transfer.js';
export type {TopicOutline} from './topic-outline.js';
export type {TopicExtract} from './topic-extract.js';
export {previewRelationDeletion,publicRelationDeletionPreview} from './relation-deletion.js';
export {analyzeSelectedDisplays} from './selection-facts.js';
export type {RelationDeletionOperation,RelationDeletionPreview,RelationDeletionBlocker} from './relation-deletion.js';
export type {NodeDeletionOperation,NodeDeletionPreview,NodeDeletionBlocker,NodeDeletionRelation,NodeDeletionView,NodeDeletionCitation,NodeDeletionFieldReference,NodeDeletionSource} from './node-deletion.js';
export {prepareRelationDraft,type DraftValue,type RelationDraftDifference,type RelationDraftChoice,type RelationDraftPlan} from './relation-draft.js';
export {preserveWorkspaceEdits} from './preserve-workspace.js';
export type {HistoryAction,WorkspaceSession,HistoryRequest,PreparedHistoryAction,HistoryCommitResult,WorkspaceHistoryCheckpoint,WorkspaceHistoryCheckpointReader,WorkspaceHistoryInspection,WorkspaceHistoryStore,WorkspaceHistoryApi} from './history-contract.js';
export {createWorkspaceHistoryApi,createInMemoryWorkspaceHistoryStore,digestHistoryRequest,digestHistoryCheckpoint,diagnoseCheckpointCitationResources,inspectWorkspaceHistorySession,verifyWorkspaceHistoryTransition} from './workspace-history.js';
export {previewRecordFusion,publicRecordFusionPreview,prepareRecordSeparation} from './record-fusion.js';
export {previewContextVersionRestore} from './fusion-context.js';
export type {RestoreContextVersionOperation,ContextRemap,ContextRestoreMappingGroup} from './fusion-context.js';
export {describeFusionRecord} from './fusion-alias.js';
export type {RecordFusionOperation,RecordFusionPreview,FusionBlocker,FusionFieldValue,FusionFieldOrigin,FusionFieldSource,FusionFieldImpact,FusionSeparationEffect,FusionSeparationImpact} from './record-fusion.js';
export type {VersionedWorkspaceBatchResult} from './versioned-batch.js';
export {previewRelationLayerDeletion,stageRelationLayerDeletion,publicRelationLayerDeletionPreview,undoRelationLayerDeletion,redoRelationLayerDeletion} from './relation-layer-deletion.js';
export type {RelationLayerDeletionOperation,RelationLayerDeletionPreview,RelationLayerDeletionHistory,RelationLayerDeletionBlocker,RelationLayerDeletionRetention} from './relation-layer-deletion.js';
export {previewRelationReconnect,stageRelationReconnect,undoRelationReconnect,redoRelationReconnect,publicRelationReconnectPreview} from './relation-reconnect.js';
export type {RelationReconnectOperation,RelationReconnectPreview,RelationReconnectHistory,RelationReconnectEndpoint,RelationReconnectBlocker} from './relation-reconnect.js';
export {planWorkspaceSelectionCopy,commitWorkspaceSelectionCopy,restoreWorkspaceSelectionCopy} from './copy-citation-transaction.js';
export type {CitationCopyIdKind,CitationCopyIdFactory,VersionedCopyWorkspace,CitationCopyMapping,CitationPreservingCopyConflict,CitationPreservingCopyRequest,
  CitationPreservingCopyPlan,CitationPreservingCopyHistory} from './copy-citation-transaction.js';
export {CutClipboardController} from './cut-clipboard.js';
export type {CutWorkspaceVersion,CutClipboardSelection,CutPasteTarget,CutPastePreview,CutPasteNodePreview,CutPasteConflict,CutPasteRelationEffect,CutPasteStage} from './cut-clipboard.js';
export {defaultNodeOperations,defaultRelationOperations,type DefaultNodeInput,type DefaultRelationInput} from './default-authoring.js';
export {stageLayerAuthoring,stageCoordinatedLayerHistory,stageLayerWorkspaceHistory,assertIndependentViewHistory,
  type LayerCreationInput,type LayerCreationDisplay,type CoordinatedLayerHistoryEntry} from './layer-authoring.js';
export {planCanvasLink,canCompleteCanvasLink,type CanvasLinkInput} from './canvas-link.js';
export {allocateIdentityMap,rewriteDeclaredInstanceFields,rewriteRelationParticipants,type ScopedIdFactory,type DeclaredReferenceMaps} from './identity-mapping.js';
export {planInstanceImport,verifyInstanceImportPlan,type InstanceImportPlan,type InstanceIdentityKind,type InstanceIdFactory} from './instance-import.js';
export {planRelationParticipantEdit,assertNoNewInvalidRelationBranches,type ParticipantImpact,type ParticipantEditPlan} from './relation-participant-edit.js';
export {planStructuralViewChange,StructuralDependencyError} from './structural-view-plan.js';
export type {StructuralDependencyImpact} from './structural-view-plan.js';
export {planSelectedLayerCopy,stageSelectedLayerCopy,type CopyIdFactory,type CopyIdKind,type SelectedLayerCopyInput,
  type SelectedLayerCopyPreview,type SelectedLayerCopyStyleEffects,type SelectedLayerCopyOptions} from './copy-selection.js';
export {CutPasteHistoryController} from './cut-paste-history.js';
