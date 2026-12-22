import {useRef, useState} from 'react';
import type {GraphDeletion} from '../../../../../packages/workspace-commands/src/index.js';
import {
  type ProjectDisplayDeletionPreview,
  type ProjectRecordsDeletionPreview,
  type ProjectRecordDeletionPreview,
  type ProjectRelationDeletionPreview,
} from '../../project-service';
import type {CanvasSelectionItem} from '../../../../../packages/view-engine/src/index.js';
import {useCanvasDialogFocus} from '../../useCanvasDialogFocus';

export function useDeletionState() {
  const [deletePrompt, setDeletePrompt] = useState<{
    operation: GraphDeletion;
    label: string;
    error?: string;
    detail?: string;
    pending?: boolean;
    preview?: ProjectRecordDeletionPreview;
    relationPreview?: ProjectRelationDeletionPreview;
    key?: string;
    revision?: number;
    blockingReasons?: string[];
    relationDetails?: Record<string, {label: string; removedRoles: string[]; missingRoles: string[]}>;
    names?: {
      records: Record<string, string>;
      relations: Record<string, string>;
      sources: Record<string, string>;
      fields: Record<string, string>;
    };
  }>();
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [selectionDelete, setSelectionDelete] = useState<{
    mode: 'display' | 'shared';
    key: string;
    session: string;
    viewId: string;
    selection: CanvasSelectionItem[];
    displayIds: string[];
    recordIds: string[];
    pending?: 'preview' | 'commit';
    displayPreview?: ProjectDisplayDeletionPreview;
    sharedPreview?: ProjectRecordsDeletionPreview;
    error?: string;
  }>();
  // Each preview owns its cloned selection. Cancellation releases that read
  // immediately. Only an explicitly confirmed write must finish.
  const selectionDeleteBusy = useRef<CanvasSelectionItem[] | 'commit' | undefined>(undefined);
  const selectionConfirmation = useCanvasDialogFocus(!!selectionDelete);
  const deletionConfirmation = useCanvasDialogFocus(!!deletePrompt);

  return {
    deletePrompt,
    setDeletePrompt,
    deleteBusy,
    setDeleteBusy,
    selectionDelete,
    setSelectionDelete,
    selectionDeleteBusy,
    selectionConfirmation,
    deletionConfirmation,
  };
}
