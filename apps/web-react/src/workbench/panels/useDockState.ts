import {useEffect, useRef, useState} from 'react';
import {useEditorLayout} from '../../WorkspacePanels';
import {useWritingWindows} from '../../useWritingWindows';
import {useReducedMotion} from '../../spatial/motion-config';
import {useWorkbenchShortcuts} from '../../useWorkbenchShortcuts';
import type {ReadingDock} from '../reading/visit-types';
import type {Session} from '../project/useSessionState';

export function useDockState({session}: {session: Session}) {
  const {startPage} = session;
  const [topicHost, setTopicHost] = useState<HTMLDivElement | null>(null);
  const [semanticEditHost, setSemanticEditHost] = useState<HTMLSpanElement | null>(null);
  const [checkpointHost, setCheckpointHost] = useState<HTMLSpanElement | null>(null);
  const [saveHost, setSaveHost] = useState<HTMLSpanElement | null>(null);
  const layout = useEditorLayout();
  const {place: hierarchyPlace, move: setHierarchyPlace} = layout.hierarchy;
  const {place: inspectorPlace, move: setInspectorPlace} = layout.inspector;
  const editorHierarchy = hierarchyPlace !== 'hidden';
  const [dockTab, setDockTab] = useState<ReadingDock['dockTab']>('layers');
  const shortcuts = useWorkbenchShortcuts(!startPage);
  const composingInput = useRef(false);
  const [inspectOpen, setInspectOpen] = useState(false);
  const editors = useWritingWindows();
  const restoredPinsSession = useRef<string | undefined>(undefined);
  const reducedMotion = useReducedMotion();
  const [narrow, setNarrow] = useState<boolean>(() => typeof window !== 'undefined' && window.innerWidth < 720);
  useEffect(() => {
    const onResize = () => setNarrow(window.innerWidth < 720);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return {
    topicHost, setTopicHost, semanticEditHost, setSemanticEditHost, checkpointHost, setCheckpointHost,
    saveHost, setSaveHost, layout, hierarchyPlace, setHierarchyPlace, inspectorPlace, setInspectorPlace,
    editorHierarchy, dockTab, setDockTab, shortcuts, composingInput, inspectOpen, setInspectOpen, editors,
    restoredPinsSession, reducedMotion, narrow
  };
}

export type Dock = ReturnType<typeof useDockState>;
