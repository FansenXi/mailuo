import {useRef, useState} from 'react';
import {type HandoffHandle, type CanvasCreationHandle, type CanvasCreateDraft} from '../../CanvasCreationSession';

export function useCreationState(){
  const [canvasCreateDraft,setCanvasCreateDraftValue]=useState<CanvasCreateDraft>();
  const [canvasCreateConfirmed,setCanvasCreateConfirmed]=useState(false);
  const creationHandoff=useRef<HandoffHandle>(null);
  const creationSession=useRef<CanvasCreationHandle>(null);
  const canvasCreateDraftRef=useRef<CanvasCreateDraft|undefined>(undefined);
  const [recordCreationLayer,setRecordCreationLayer]=useState<{scope:string;id:string}>();

  return {
    canvasCreateDraft, setCanvasCreateDraftValue, canvasCreateConfirmed, setCanvasCreateConfirmed,
    creationHandoff, creationSession, canvasCreateDraftRef, recordCreationLayer, setRecordCreationLayer
  };
}

export type Creation = ReturnType<typeof useCreationState>;
