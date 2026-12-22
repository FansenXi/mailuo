import {createEditActivity} from '../../edit-activity';
import {useRef, useState} from 'react';
import type {ProjectCopyPreview} from '../../project-service';
import type {CanvasSelectionItem} from '../../../../../packages/view-engine/src/index.js';

export function useClipboardState() {
  const [cutMark, setCutMark] = useState<{
    session: string;
    revision: number;
    viewId: string;
    initialLayerId: string;
    nodes: {id: string; name: string; layerName: string; x: number; y: number}[];
  }>();
  const [cutPanelOpen, setCutPanelOpen] = useState(false);
  const cutPreviewView = useRef<string | undefined>(undefined);
  const cutPreviewSelection = useRef<CanvasSelectionItem[] | undefined>(undefined);
  const [copyDisplayIds, setCopyDisplayIds] = useState<string[]>();
  const copyPlanRef = useRef<{key: string; plan: ProjectCopyPreview; selection: CanvasSelectionItem[]} | undefined>(undefined);
  const copyPanelOpen = !!copyDisplayIds;
  // A new cut and a branch copy replace each other's clipboard. Keep one
  // owner through the input queue and the service reply, also for Ctrl+X.
  const [branchActivity] = useState(createEditActivity);

  return {
    cutMark,
    setCutMark,
    cutPanelOpen,
    setCutPanelOpen,
    cutPreviewView,
    cutPreviewSelection,
    copyDisplayIds,
    setCopyDisplayIds,
    copyPlanRef,
    copyPanelOpen,
    branchActivity,
  };
}
