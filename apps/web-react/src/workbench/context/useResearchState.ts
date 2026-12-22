import type {ContextGroup} from '../../edit-request';
import {useCallback, useMemo, useRef, useState} from 'react';
import type {ProjectContextPreview} from '../../project-service';
import {parseContextProjectionConfig, type ResearchContextDocument} from '../../../../../packages/context-engine/src/index.js';
import type {CanvasSelectionItem} from '../../../../../packages/view-engine/src/index.js';
import type {CameraStateSnapshot as SpatialCameraSnapshot} from '../../spatial/contracts';
import type {ContextVisit} from '../reading/visit-types';
import type {Session} from '../project/useSessionState';
import type {Transitions} from '../navigation/useTransitionsState';

export function useResearchState({session, transitions}: {session: Session; transitions: Transitions}) {
  const {draftSession, ws} = session;
  const {mode} = transitions;
  const resumedContext = useRef<
    {session: string; id: string; groupId: string; incoming?: string; latest: ResearchContextDocument; paths: string[]} | undefined
  >(undefined);
  const contextRestorePlans = useRef(new Map<string, ProjectContextPreview>());
  const [contextHistoryDraft, setContextHistoryDraft] = useState(false);
  const contextRestoreDraftGuard = useRef(false);
  const restoringContext = useRef<{session: string; target: string} | undefined>(undefined);
  const [restoreWriting, setRestoreWriting] = useState(false);
  const [queuedRestoreChoice, setQueuedRestoreChoice] = useState<
    {session: string; target: string; kind: 'view' | 'context' | 'mode'; id: string; ready: boolean} | undefined
  >();
  const [contextDraftTarget, setContextDraftTarget] = useState<string>();
  const contextDraftDirtyRef = useRef(false);
  const contextContentDirtyRef = useRef(false);
  const reportContextDraft = useCallback((dirty: boolean, target?: string, contentDirty = dirty) => {
    contextDraftDirtyRef.current = dirty;
    contextContentDirtyRef.current = contentDirty;
    setContextHistoryDraft(dirty);
    setContextDraftTarget(target);
  }, []);
  const [requestedPin, setRequestedPin] = useState<{contextId: string; recordId: string; axis: 'x' | 'y'; nonce: string}>();
  const liveContextGroups = useRef(new Map<string, ContextGroup>());
  const [contextId, setContextId] = useState('');
  const contextRestoreTarget = useRef('');
  contextRestoreTarget.current = JSON.stringify([draftSession, contextId, mode, ws?.view.id]);
  const [unitScope, setUnitScope] = useState<{contextId: string; sectionId: string}>();
  const [unitTrail, setUnitTrail] = useState<ContextVisit[]>([]);
  const [entryAnchor, setEntryAnchor] = useState('');
  const [contextEntry, setContextEntry] = useState<{
    scope: string;
    recordId: string;
    renderId?: string;
    selection: CanvasSelectionItem[];
    camera: SpatialCameraSnapshot;
  }>();
  const context = ws?.contexts?.find((item) => item.context.id === contextId);
  const scopedSection =
    unitScope && unitScope.contextId === contextId ? context?.sections.find((section) => section.id === unitScope.sectionId) : undefined;
  const contextPolicy = useMemo(
    () => (ws?.view.contextProjection ? parseContextProjectionConfig(ws.view.contextProjection) : null),
    [ws?.view],
  );
  const [contextView, setContextView] = useState<{contextId: string; viewId: string}>();

  return {
    resumedContext, contextRestorePlans, contextHistoryDraft, contextRestoreDraftGuard, restoringContext,
    restoreWriting, setRestoreWriting, queuedRestoreChoice, setQueuedRestoreChoice, contextDraftTarget,
    contextDraftDirtyRef, contextContentDirtyRef, reportContextDraft, requestedPin, setRequestedPin,
    liveContextGroups, contextId, setContextId, contextRestoreTarget, unitScope, setUnitScope, unitTrail,
    setUnitTrail, entryAnchor, setEntryAnchor, contextEntry, setContextEntry, context, scopedSection,
    contextPolicy, contextView, setContextView
  };
}
