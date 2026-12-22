import {useCanvasSelection} from '../../useCanvasSelection';
import {useRef, useState} from 'react';
import {type CanvasSelectionItem} from '../../../../../packages/view-engine/src/index.js';

export function useSelectionState(){
  const {canvasSelection,canvasSelectionRef,replaceSelection,selectRecordId,selected,selectedNodeRenderId}=useCanvasSelection();
  const selectedRecordRef=useRef(selected);
  selectedRecordRef.current=selected;
  // An explicit pick belongs to one selection and one edit revision. Creation,
  // rename, undo and session restoration can all leave a keyboard selection.
  const [linkPick,setLinkPick]=useState<{selection:CanvasSelectionItem[];revision:number;scope:string}>();
  const canvasSelectionScope=useRef<string|undefined>(undefined);

  return {
    canvasSelection, canvasSelectionRef, replaceSelection, selectRecordId, selected, selectedNodeRenderId,
    selectedRecordRef, linkPick, setLinkPick, canvasSelectionScope
  };
}

export type Selection = ReturnType<typeof useSelectionState>;
