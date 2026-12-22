import {useRef, useState} from 'react';
import type {ComparisonPlace} from '../../comparison-place';
import type {CanvasSelectionItem} from '../../../../../packages/view-engine/src/index.js';
import type {ReadingScope, PreviewReadingPlan} from '../../preview-reading';
import type {VisitStack} from '../../visit-stack';
import type {DisplayPick} from '../../spatial/contracts';
import type {ReadingSession, ReadingDock, LayerVisit, LayerCamera} from './visit-types';
import type {Dock} from '../panels/useDockState';

export function useReaderState({dock}: {dock: Dock}) {
  const {editorHierarchy} = dock;
  const comparisonBody = useRef<HTMLDivElement>(null);
  const pendingComparison = useRef<{scope: string; primary: string; other: ComparisonPlace} | undefined>(undefined);
  // The file reader starts with the whole canvas. An author preview inherits
  // the docks, but changes to their visibility are local to this reading session.
  const [previewReading, setPreviewReading] = useState<ReadingSession>();
  // Scope a camera request to the exact selection that passed draft/live
  // checks. Travel and undo replace that selection even for the same record.
  const [pick, setPick] = useState<{
    view?: string;
    scope?: ReadingScope;
    selection: CanvasSelectionItem[];
    intent: DisplayPick;
    held?: PreviewReadingPlan;
  }>();
  const [expandedSummary, setExpandedSummary] = useState<string>();
  const hierarchyOpen = previewReading?.hierarchy ?? editorHierarchy;
  const detailsOpen = previewReading ? previewReading.details === true : true;
  function showReadingDock(dock: 'hierarchy' | 'details', open: boolean) {
    const floating = window.matchMedia('(max-width:820px)').matches;
    setPreviewReading((previous) => {
      if (!previous || previous[dock] === open) return previous;
      const exclusive = floating && open ? {hierarchy: false, details: false} : undefined;
      return {...previous, ...exclusive, [dock]: open};
    });
  }
  // One edit viewpoint recorded when the preview opens; leaving the preview restores exactly it.
  const previewEditSnapshot = useRef<
    | {
        viewId: string;
        dock: ReadingDock;
        authoringLayerId: string;
        canvasSelection: CanvasSelectionItem[];
        searchPicked: string[];
        editingReveal?: {viewScope: string; layerId: string};
        routeReveal?: {viewScope: string; layerId: string};
        layerVisits: VisitStack<LayerVisit>;
        focusContextRenderIds?: ReadonlySet<string>;
        camera?: LayerCamera;
        zoom: number;
      }
    | undefined
  >(undefined);

  return {
    comparisonBody, pendingComparison, previewReading, setPreviewReading, pick, setPick, expandedSummary,
    setExpandedSummary, hierarchyOpen, detailsOpen, showReadingDock, previewEditSnapshot
  };
}
