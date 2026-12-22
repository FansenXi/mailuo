import type {ReactNode} from 'react';
import {canvasEditShortcut} from '../../canvas-edit-shortcuts';
import {hasVisibleDialog} from '../../useCanvasDialogFocus';
import type {ReadingSelection} from '../reading/useReadingSelection';
import type {Reader} from '../reading/useReaderState';
import type {Panels} from './usePanels';
import type {History} from '../project/useHistory';
import type {Files} from '../project/useFilesState';
import type {SearchForm} from '../search/useSearchFormState';
import type {TopicCommands} from '../canvas/useTopicCommands';
import type {Layers} from '../layers/useLayersState';
import type {Selection} from '../canvas/useSelectionState';
import type {Viewport} from '../canvas/useViewportState';
import type {Dock} from './useDockState';
import type {Session} from '../project/useSessionState';
import type {Clipboard} from '../canvas/useClipboardState';
import type {Styles} from '../layers/useStylesState';
import type {Creation} from '../canvas/useCreationState';
import type {CanvasCommands} from '../canvas/useCanvasCommands';

type Inputs = {
  readingSelection: ReadingSelection; reader: Reader; panels: Panels; history: History; files: Files;
  searchForm: SearchForm; topicCommands: TopicCommands; layers: Layers; selection: Selection;
  viewport: Viewport; dock: Dock; session: Session; clipboard: Clipboard; styles: Styles; creation: Creation;
  canvasCommands: CanvasCommands;
  children: ReactNode;
};

export function WorkbenchFrame({
  readingSelection: {singleReader, partner},
  reader: {previewReading, hierarchyOpen, detailsOpen},
  panels: {shelfOpen, hierarchy, panelPlace},
  history: {historyPending, writingWorkspace},
  files: {projectPreparing},
  searchForm: {pendingSearchEnter, setPendingSearchEnter, reveal},
  topicCommands: {topicMode},
  layers: {layerWorkspaceMode, layerEditorOpen, layerActivity},
  selection: {canvasSelection},
  viewport: {topicCanvas},
  dock: {composingInput},
  session: {projectReadOnly},
  clipboard: {cutPanelOpen, copyPanelOpen, branchActivity},
  styles: {stylePanelOpen, nodeStyleOpen},
  creation: {canvasCreateDraft},
  canvasCommands: {canvasEdits},
  children,
}: Inputs){
  return <>
    <div className="workspace workbench" data-comparing={singleReader&&!!partner&&!!previewReading||undefined} data-shelf={shelfOpen||undefined} data-hierarchy={hierarchyOpen&&hierarchy.panel.place==='docked'} data-details={detailsOpen&&panelPlace==='docked'} data-file-reader={previewReading?.fromFile||undefined} inert={historyPending||projectPreparing?true:undefined} onPointerDownCapture={event=>{if(pendingSearchEnter&&event.target instanceof Element&&!event.target.closest('.floating-search'))setPendingSearchEnter(undefined);
      if(event.target instanceof HTMLCanvasElement&&event.target.closest('.spatial-canvas-host')){event.target.tabIndex=0;event.target.focus({preventScroll:true});}}}
      onClick={event=>{
        if(event.detail>0&&event.target instanceof Element&&event.target.closest('.citation-evidence > summary')&&
          topicMode&&layerWorkspaceMode==='edit'&&canvasSelection.length===1&&!event.target.closest('dialog')){
          const canvas=topicCanvas.current?.querySelector('canvas');
          if(canvas){canvas.tabIndex=0;canvas.focus({preventScroll:true});}
        }
      }}
      onKeyDownCapture={event=>{
        const target=event.target as HTMLElement;
        if(event.defaultPrevented||event.nativeEvent.isComposing||event.keyCode===229||composingInput.current||event.repeat||event.altKey||event.shiftKey||
          target.isContentEditable||target.closest('button,a[href],summary,input,textarea,select,[role="button"],[contenteditable]:not([contenteditable="false"]),[role="dialog"]')||
          !target.closest('.spatial-canvas-host')||
          hasVisibleDialog()||
          projectReadOnly||projectPreparing||!topicMode||layerWorkspaceMode==='preview'||cutPanelOpen||
          layerEditorOpen||stylePanelOpen||nodeStyleOpen||copyPanelOpen||!!canvasCreateDraft||!!reveal)return;
        const key=canvasEditShortcut(event.nativeEvent);
        if(!key)return;
        const command=canvasEdits[key];
        if(!command||branchActivity.pending()||layerActivity.pending()||writingWorkspace.current)return;
        event.preventDefault();
        command();
      }} onCompositionStartCapture={()=>{composingInput.current=true;}} onCompositionEndCapture={()=>{composingInput.current=false;}}>
    {children}

    </div>
  </>;
}
