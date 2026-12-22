import {useRef, useState} from 'react';
import type {ProjectDestination} from '../../ProjectExitDialog';
import {useMenuKeys} from '../../WorkbenchMenu';
import {useDismissiblePopup} from '../../use-dismissible-popup';

export function useFilesState() {
  const [sharing, setSharing] = useState<{session: string; revision: number; viewId: string}>();
  const [projectPanelOpen, setProjectPanelOpen] = useState(false),
    [projectPreparing, setProjectPreparing] = useState(false);
  const projectPanelAnchor = useRef<HTMLButtonElement>(null);
  const projectPanelRef = useDismissiblePopup<HTMLDivElement>(
    projectPanelOpen,
    () => setProjectPanelOpen(false),
    projectPanelAnchor,
    'menu',
  );
  const fileKeys = useMenuKeys(projectPanelOpen, setProjectPanelOpen, projectPanelAnchor, projectPanelRef);
  const [pendingNavigation, setPendingNavigation] = useState<ProjectDestination>();
  const [pendingImportFile, setPendingImportFile] = useState<File>();
  const allowNavigation = useRef(false),
    importChoiceRevision = useRef<number | undefined>(undefined),
    importChoiceDraft = useRef<number | undefined>(undefined);
  const fileInput = useRef<HTMLInputElement>(null);

  return {
    sharing,
    setSharing,
    projectPanelOpen,
    setProjectPanelOpen,
    projectPreparing,
    setProjectPreparing,
    projectPanelAnchor,
    projectPanelRef,
    fileKeys,
    pendingNavigation,
    setPendingNavigation,
    pendingImportFile,
    setPendingImportFile,
    allowNavigation,
    importChoiceRevision,
    importChoiceDraft,
    fileInput,
  };
}

export type Files = ReturnType<typeof useFilesState>;
