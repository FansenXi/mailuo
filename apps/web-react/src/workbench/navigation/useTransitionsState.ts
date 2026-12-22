import {useRef, useState} from 'react';
import type {RecordEntity} from '../../../../../packages/core-model/src/index.js';
import type {Mode, ModeContinuation, SelectOptions} from './selection-types';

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
  const chooseSearchResultRef = useRef<
    ((record: RecordEntity, discardPosition?: boolean, afterLive?: boolean, discardLiterature?: boolean) => void) | undefined
  >(undefined);
  const chooseSearchDisplayRef = useRef<
    | ((
        record: RecordEntity,
        displayId: string,
        additive: boolean,
        afterLive?: boolean,
        discardPosition?: boolean,
        discardLiterature?: boolean,
      ) => void)
    | undefined
  >(undefined);
  const selectCanvasRecordRef = useRef<
    ((id: string | null, renderId?: string, additive?: boolean, options?: SelectOptions) => void) | undefined
  >(undefined);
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
    chooseSearchResultRef,
    chooseSearchDisplayRef,
    selectCanvasRecordRef,
    selectAuthoringLayerRef,
  };
}

export type Transitions = ReturnType<typeof useTransitionsState>;
