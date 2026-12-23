import type {ReactNode} from 'react';
import {canvasEditShortcut} from '../../canvas-edit-shortcuts';
import {hasVisibleDialog} from '../../useCanvasDialogFocus';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {WorkspaceActions} from '../useWorkspaceActions';

// Native dialogs can return focus during a React commit, while synthetic
// events are suppressed. Scope the hint to this window without a root
// :has(:focus-within) invalidating every canvas label on each focus change.
function trackCanvasFocus(root: HTMLDivElement | null) {
  if (!root) return;
  const update = () => {
    const host = root.ownerDocument.activeElement?.closest('.spatial-canvas-host');
    root.toggleAttribute('data-canvas-focus', !!host && root.contains(host));
  };
  update();
  root.addEventListener('focusin', update, true);
  root.addEventListener('focusout', update, true);
  return () => {
    root.removeEventListener('focusin', update, true);
    root.removeEventListener('focusout', update, true);
  };
}

type Inputs =
  Pick<WorkbenchState,
    'reader' | 'files' | 'searchForm' | 'layers' | 'selection' | 'viewport' | 'dock' | 'session' | 'clipboard' |
    'styles' | 'creation'
  > &
  Pick<WorkspaceModel, 'readingSelection' | 'history'> &
  Pick<WorkspaceActions, 'panels' | 'topicCommands' | 'canvasCommands'> &
  {children: ReactNode};

export function WorkbenchFrame({
  reader: {previewReading, hierarchyOpen, detailsOpen},
  files: {projectPreparing},
  searchForm: {pendingSearchEnter, setPendingSearchEnter, reveal},
  layers: {layerWorkspaceMode, layerEditorOpen, layerActivity},
  selection: {canvasSelection},
  viewport: {topicCanvas},
  dock: {composingInput},
  session: {projectReadOnly},
  clipboard: {cutPanelOpen, copyPanelOpen, branchActivity},
  styles: {stylePanelOpen, nodeStyleOpen},
  creation: {canvasCreateDraft},
  readingSelection: {singleReader, partner},
  history: {historyPending, writingWorkspace},
  panels: {shelfOpen, hierarchy, panelPlace},
  topicCommands: {topicMode},
  canvasCommands: {canvasEdits},
  children,
}: Inputs) {
  return (
    <>
      <div
        className="workspace workbench"
        data-comparing={(singleReader && !!partner && !!previewReading) || undefined}
        data-shelf={shelfOpen || undefined}
        data-hierarchy={hierarchyOpen && hierarchy.panel.place === 'docked'}
        data-details={detailsOpen && panelPlace === 'docked'}
        data-file-reader={previewReading?.fromFile || undefined}
        inert={historyPending || projectPreparing ? true : undefined}
        ref={trackCanvasFocus}
        onPointerDownCapture={(event) => {
          if (pendingSearchEnter && event.target instanceof Element && !event.target.closest('.floating-search'))
            setPendingSearchEnter(undefined);
          if (event.target instanceof HTMLCanvasElement && event.target.closest('.spatial-canvas-host')) {
            // Blank placement hands focus straight to the naming field.
            // Focusing the WebGL canvas first forces two synchronous
            // workbench layouts and can blur the previous editor twice.
            if (event.button === 0 && !event.shiftKey && event.target.closest('[data-creating-node]') &&
                !event.target.closest('[data-create-target]')) {
              event.preventDefault();
              return;
            }
            if (event.target.tabIndex !== 0) event.target.tabIndex = 0;
            event.target.focus({preventScroll: true});
          }
        }}
        onClick={(event) => {
          if (
            event.detail > 0 &&
            event.target instanceof Element &&
            event.target.closest('.citation-evidence > summary') &&
            topicMode &&
            layerWorkspaceMode === 'edit' &&
            canvasSelection.length === 1 &&
            !event.target.closest('dialog')
          ) {
            const canvas = topicCanvas.current?.querySelector('canvas');
            if (canvas) {
              canvas.tabIndex = 0;
              canvas.focus({preventScroll: true});
            }
          }
        }}
        onKeyDownCapture={(event) => {
          const target = event.target as HTMLElement;
          if (
            event.defaultPrevented ||
            event.nativeEvent.isComposing ||
            event.keyCode === 229 ||
            composingInput.current ||
            event.repeat ||
            event.altKey ||
            event.shiftKey ||
            target.isContentEditable ||
            target.closest(
              'button,a[href],summary,input,textarea,select,[role="button"],[contenteditable]:not([contenteditable="false"]),[role="dialog"]',
            ) ||
            !target.closest('.spatial-canvas-host') ||
            hasVisibleDialog() ||
            projectReadOnly ||
            projectPreparing ||
            !topicMode ||
            layerWorkspaceMode === 'preview' ||
            cutPanelOpen ||
            layerEditorOpen ||
            stylePanelOpen ||
            nodeStyleOpen ||
            copyPanelOpen ||
            !!canvasCreateDraft ||
            !!reveal
          )
            return;
          const key = canvasEditShortcut(event.nativeEvent);
          if (!key) return;
          const command = canvasEdits[key];
          if (!command || branchActivity.pending() || layerActivity.pending() || writingWorkspace.current) return;
          event.preventDefault();
          command();
        }}
        onCompositionStartCapture={() => {
          composingInput.current = true;
        }}
        onCompositionEndCapture={() => {
          composingInput.current = false;
        }}
      >
        {children}
      </div>
    </>
  );
}
