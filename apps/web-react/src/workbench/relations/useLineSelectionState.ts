import {useRef, useState} from 'react';
import type {RelationLineHit} from '../../network-display';

export function useLineSelectionState() {
  const [removingBranch, setRemovingBranch] = useState<string>();
  // A relation inspection belongs to a specific occurrence and selection.
  // Moving to a different record must not dismiss a new inspection opened in
  // that same transition (in particular, transferring from reading to edit).
  const [relationSelection, setRelationSelection] = useState<{id: string; renderId?: string; subject: string}>();
  const selectedRelationId = relationSelection?.id ?? '',
    selectedRelationRenderId = relationSelection?.renderId;
  const [relationLineChoices, setRelationLineChoices] = useState<RelationLineHit[]>([]);
  const [relationPanelSide, setRelationPanelSide] = useState<'left' | 'right'>('right');
  const relationFinderSelection = useRef<{trigger: HTMLElement; focusPending: boolean} | undefined>(undefined);
  const relationInspector = useRef<HTMLDivElement>(null);
  function clearRelationSelection() {
    latestLine.current = undefined;
    setRelationSelection(undefined);
    setRelationLineChoices([]);
    setRemovingBranch(undefined);
    relationFinderSelection.current = undefined;
  }
  const latestLine = useRef<{displayId: string; branchId?: string} | undefined>(undefined);

  return {
    removingBranch,
    setRemovingBranch,
    relationSelection,
    setRelationSelection,
    selectedRelationId,
    selectedRelationRenderId,
    relationLineChoices,
    setRelationLineChoices,
    relationPanelSide,
    setRelationPanelSide,
    relationFinderSelection,
    relationInspector,
    clearRelationSelection,
    latestLine,
  };
}
