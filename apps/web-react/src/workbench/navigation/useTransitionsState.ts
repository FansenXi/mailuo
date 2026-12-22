import {useRef, useState} from 'react';
import type {Mode, ModeContinuation} from './selection-types';

export function useTransitionsState() {
  const [mode, setMode] = useState<Mode>('explore');
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const transitionIntent = useRef(0);
  const changeModeRef = useRef<((next: Mode, discardDraft?: boolean, after?: ModeContinuation, afterLive?: boolean) => void) | undefined>(
    undefined,
  );
  const changeWorkspaceViewRef = useRef<((id: string, discardDraft?: boolean, afterLive?: boolean) => void) | undefined>(undefined);
  const requestNavigationRef = useRef<((action: 'home' | 'new' | 'import', afterLive?: boolean) => void) | undefined>(undefined);
  const selectAuthoringLayerRef = useRef<
    | ((id: string, options: {additive: boolean; selectionOnly?: boolean}, discardLiterature?: boolean, afterLive?: boolean) => void)
    | undefined
  >(undefined);

  return {
    mode,
    setMode,
    modeRef,
    transitionIntent,
    changeModeRef,
    changeWorkspaceViewRef,
    requestNavigationRef,
    selectAuthoringLayerRef,
  };
}

export type Transitions = ReturnType<typeof useTransitionsState>;
