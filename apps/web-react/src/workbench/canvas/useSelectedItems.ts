import {useEffect} from 'react';
import {type SemanticConfig} from '../../../../../packages/projection-engine/src/semantic.js';
import {liveDisplaySelection} from '../../edit-display-focus';
import type {Clipboard} from './useClipboardState';
import type {Session} from '../project/useSessionState';
import type {History} from '../project/useHistory';
import type {Feedback} from '../project/useFeedbackState';
import type {Selection} from './useSelectionState';
import type {Views} from '../layers/useViews';
import type {SearchForm} from '../search/useSearchFormState';
import type {Viewport} from './useViewportState';
import type {AuthoredScene} from './useAuthoredScene';

type Inputs = {
  clipboard: Clipboard; session: Session; history: History; feedback: Feedback; selection: Selection;
  views: Views; searchForm: SearchForm; viewport: Viewport; authoredScene: AuthoredScene;
};

export function useSelectedItems({
  clipboard: {cutPanelOpen, cutMark, cutPreviewView, cutPreviewSelection, setCutPanelOpen},
  session: {ws, revision},
  history: {projectService},
  feedback: {setNotice},
  selection: {
    canvasSelectionScope, replaceSelection, canvasSelectionRef, canvasSelection, linkPick, selected,
    selectedNodeRenderId
  },
  views: {viewScopeId, authoredConfig},
  searchForm: {setSearchPicked},
  viewport: {latestNodeDisplay},
  authoredScene: {authoredCanvas},
}: Inputs){
  useEffect(()=>{
    if(cutPanelOpen&&cutMark&&ws?.view.id!==cutPreviewView.current){
      try{projectService.cancelCutPreview();}catch{/* A pending preview will be rejected by its session checks. */}
      cutPreviewSelection.current=undefined;setCutPanelOpen(false);setNotice('视图已变化，请重新选择粘贴位置并预览。');
    }
  },[cutPanelOpen,cutMark,ws?.view.id,projectService]);
  useEffect(()=>{
    if(canvasSelectionScope.current!==viewScopeId){
      canvasSelectionScope.current=viewScopeId;
      setSearchPicked([]);replaceSelection([]);return;
    }
    const current=canvasSelectionRef.current;
    if(!current.length)return;
    const retained=liveDisplaySelection(authoredConfig,current);
    if(retained.length===current.length)return;
    replaceSelection(retained);
    setSearchPicked(previous=>previous.filter(id=>retained.some(item=>item.renderId===id)));
    latestNodeDisplay.current=retained.at(-1)?.nodeDisplayId;
  },[viewScopeId,authoredConfig,canvasSelection,replaceSelection]);
  const pickedOrigin=linkPick&&linkPick.selection===canvasSelection&&linkPick.scope===viewScopeId&&linkPick.revision===revision
    ?canvasSelection[0]:undefined;
  const semanticConfig=authoredConfig?undefined:ws?.view.semanticProjection as SemanticConfig|undefined;
  const authoredSelection=authoredCanvas.scene?.graph.nodes.flatMap(node=>
    'nodeDisplayId' in node&&node.entityId===selected?[node]:[])??[];
  const selectedNodeDisplay=authoredSelection.find(node=>node.renderId===selectedNodeRenderId)??
    (authoredSelection.length===1?authoredSelection[0]:undefined);

  return {pickedOrigin, semanticConfig, authoredSelection, selectedNodeDisplay};
}

export type SelectedItems = ReturnType<typeof useSelectedItems>;
