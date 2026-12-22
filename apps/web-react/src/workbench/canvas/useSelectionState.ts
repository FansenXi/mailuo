import {useCanvasSelection} from '../../useCanvasSelection';
import {useRef, useState} from 'react';
import type {FieldDefinition} from '../../../../../packages/core-model/src/index.js';
import type {CanvasSelectionItem} from '../../../../../packages/view-engine/src/index.js';

export function useSelectionState() {
  const {canvasSelection, canvasSelectionRef, replaceSelection, selectRecordId, selected, selectedNodeRenderId} = useCanvasSelection();
  const selectedRecordRef = useRef(selected);
  selectedRecordRef.current = selected;
  // An explicit pick belongs to one selection and one edit revision. Creation,
  // rename, undo and session restoration can all leave a keyboard selection.
  const [linkPick, setLinkPick] = useState<{selection: CanvasSelectionItem[]; revision: number; scope: string}>();
  const canvasSelectionScope = useRef<string | undefined>(undefined);
  const [canvasRename, setCanvasRename] = useState<{
    session: string;
    viewId: string;
    selection: CanvasSelectionItem[];
    recordId: string;
    typeId: string;
    field: FieldDefinition;
    original: unknown;
    initial: string;
    occurrences: number;
  }>();

  return {
    canvasSelection,
    canvasSelectionRef,
    replaceSelection,
    selectRecordId,
    selected,
    selectedNodeRenderId,
    selectedRecordRef,
    linkPick,
    setLinkPick,
    canvasSelectionScope,
    canvasRename,
    setCanvasRename,
  };
}
