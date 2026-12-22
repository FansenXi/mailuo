import {useEffect} from 'react';
import {useProjectName} from '../../ProjectTitle';
import type {WorkbenchState} from '../useWorkbenchState';
import type {History} from './useHistory';

type Inputs =
  Pick<WorkbenchState, 'transitions' | 'layers' | 'styles' | 'clipboard' | 'fusion' | 'files' | 'feedback'> &
  {history: History};

export function useProjectMenu({
  transitions: {mode},
  layers: {layerEditorOpen},
  styles: {stylePanelOpen, nodeStyleOpen},
  clipboard: {copyPanelOpen, cutPanelOpen},
  fusion: {fusionSelection},
  files: {setProjectPanelOpen},
  feedback: {setNotice},
  history: {projectService},
}: Inputs){
  useEffect(()=>{if(mode!=='explore'||layerEditorOpen||stylePanelOpen||nodeStyleOpen||copyPanelOpen||cutPanelOpen||!!fusionSelection)setProjectPanelOpen(false);},[mode,layerEditorOpen,stylePanelOpen,nodeStyleOpen,copyPanelOpen,cutPanelOpen,fusionSelection]);
  const projectName=useProjectName(projectService,setNotice);

  return {projectName};
}

export type ProjectMenu = ReturnType<typeof useProjectMenu>;
