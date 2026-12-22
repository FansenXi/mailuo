import {useEffect} from 'react';
import {useProjectName} from '../../ProjectTitle';
import type {Transitions} from '../navigation/useTransitionsState';
import type {Layers} from '../layers/useLayersState';
import type {Styles} from '../layers/useStylesState';
import type {Clipboard} from '../canvas/useClipboardState';
import type {Fusion} from '../records/useFusionState';
import type {Files} from './useFilesState';
import type {History} from './useHistory';
import type {Feedback} from './useFeedbackState';

type Inputs = {
  transitions: Transitions; layers: Layers; styles: Styles; clipboard: Clipboard; fusion: Fusion; files: Files;
  history: History; feedback: Feedback;
};

export function useProjectMenu({
  transitions: {mode},
  layers: {layerEditorOpen},
  styles: {stylePanelOpen, nodeStyleOpen},
  clipboard: {copyPanelOpen, cutPanelOpen},
  fusion: {fusionSelection},
  files: {setProjectPanelOpen},
  history: {projectService},
  feedback: {setNotice},
}: Inputs){
  useEffect(()=>{if(mode!=='explore'||layerEditorOpen||stylePanelOpen||nodeStyleOpen||copyPanelOpen||cutPanelOpen||!!fusionSelection)setProjectPanelOpen(false);},[mode,layerEditorOpen,stylePanelOpen,nodeStyleOpen,copyPanelOpen,cutPanelOpen,fusionSelection]);
  const projectName=useProjectName(projectService,setNotice);

  return {projectName};
}

export type ProjectMenu = ReturnType<typeof useProjectMenu>;
