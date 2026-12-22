import type {ReactNode} from 'react';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';

type Inputs =
  Pick<WorkbenchState, 'transitions' | 'relations' | 'drafts'> &
  Pick<WorkspaceModel, 'tools'> &
  {children: ReactNode};

export function EditorForm({
  transitions: {mode},
  relations: {participantReview, setRelationError},
  drafts: {touchEditorDraft, markEditorDraft},
  tools: {relationChoiceBusy},
  children,
}: Inputs) {
  return (
    <>
      {mode !== 'explore' && (
        <section
          className="inspector"
          aria-label="研究编辑器"
          inert={relationChoiceBusy || !!participantReview ? true : undefined}
          onChangeCapture={(event) => {
            const target = event.target as HTMLElement;
            if (mode === 'relation') setRelationError('');
            if (mode === 'context' || mode === 'position' || target.closest('[data-live-property]')) return;
            // Page and type pickers only change what is being inspected.
            if (target.closest('[data-inspector-navigation]')) return;
            if (mode === 'record') {
              // Record inputs track their own changes. Selecting a file invalidates
              // outstanding actions without creating or replacing a record draft.
              if (target.closest('[data-record-import]')) touchEditorDraft();
              return;
            }
            markEditorDraft();
          }}
        >
          {children}
        </section>
      )}
    </>
  );
}
