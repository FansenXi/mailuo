import {createEditActivity} from '../../edit-activity';
import {useRef, useState} from 'react';
import type {ProjectInitialLayer} from '../../project-service';
import type {LayerWorkspaceMode} from '../../layer-input-mode';
import type {CanvasSelectionItem} from '../../../../../packages/view-engine/src/index.js';
import {emptyVisits, type VisitStack} from '../../visit-stack';
import {useLayoutConfirmation} from '../../useLayoutConfirmation';
import type {LayerEditorIntent} from '../navigation/selection-types';
import type {LayerVisit, LayerCamera, PendingAuthoringLayerFocus, VisitFrame} from '../reading/visit-types';

export function useLayersState() {
  const {confirmPositionChange, confirmManualLayout, layoutDialog} = useLayoutConfirmation();
  const [layerWorkspaceMode, setLayerWorkspaceMode] = useState<LayerWorkspaceMode>('edit');
  const [layerEditor, setLayerEditor] = useState<LayerEditorIntent>();
  const layerEditorOpen = !!layerEditor;
  const [initialLayerPreview, setInitialLayerPreview] = useState<(ProjectInitialLayer & {scope: string}) | undefined>();
  const layerEditorOpenRef = useRef(layerEditorOpen);
  layerEditorOpenRef.current = layerEditorOpen;
  const [layerActivity] = useState(createEditActivity);
  const [layerHistoryDraft, setLayerHistoryDraft] = useState(false);
  const [layerOtherHistoryDraft, setLayerOtherHistoryDraft] = useState(false);
  const [layerPositionOtherDraft, setLayerPositionOtherDraft] = useState(false);
  const [layerUntrackedDraft, setLayerUntrackedDraft] = useState(false);
  const [layerVisits, setLayerVisits] = useState<VisitStack<LayerVisit>>(() => emptyVisits());
  const [routeReveal, setRouteReveal] = useState<{viewScope: string; layerId: string}>();
  const [editingReveal, setEditingReveal] = useState<{viewScope: string; layerId: string}>();
  const [focusContextRenderIds, setFocusContextRenderIds] = useState<ReadonlySet<string>>();
  const layerCameraCache = useRef(new Map<string, LayerCamera>());
  const layerSelectionCache = useRef(new Map<string, {selection: CanvasSelectionItem[]; searchPicked: string[]}>());
  const skipAuthoringFocus = useRef(false);
  const pendingAuthoringLayerFocus = useRef<PendingAuthoringLayerFocus | undefined>(undefined);
  const pendingLayerFocus = useRef<
    | {
        viewScope: string;
        layerId: string;
        sourceLayerId?: string;
        nodeDisplayId: string;
        direction: 'enter' | 'exit';
        zoom?: number;
        anchor?: {x: number; y: number};
      }
    | undefined
  >(undefined);
  const pendingLayerReturn = useRef<Pick<VisitFrame, 'viewScope' | 'camera'> | undefined>(undefined);
  const [authoringLayerId, setAuthoringLayerId] = useState('');
  const authoringLayerRef = useRef<string | undefined>(undefined);

  return {
    confirmPositionChange,
    confirmManualLayout,
    layoutDialog,
    layerWorkspaceMode,
    setLayerWorkspaceMode,
    layerEditor,
    setLayerEditor,
    layerEditorOpen,
    initialLayerPreview,
    setInitialLayerPreview,
    layerActivity,
    layerHistoryDraft,
    setLayerHistoryDraft,
    layerOtherHistoryDraft,
    setLayerOtherHistoryDraft,
    layerPositionOtherDraft,
    setLayerPositionOtherDraft,
    layerUntrackedDraft,
    setLayerUntrackedDraft,
    layerVisits,
    setLayerVisits,
    routeReveal,
    setRouteReveal,
    editingReveal,
    setEditingReveal,
    focusContextRenderIds,
    setFocusContextRenderIds,
    layerCameraCache,
    layerSelectionCache,
    skipAuthoringFocus,
    pendingAuthoringLayerFocus,
    pendingLayerFocus,
    pendingLayerReturn,
    authoringLayerId,
    setAuthoringLayerId,
    authoringLayerRef,
  };
}
