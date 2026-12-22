import './workbench/styles';
import {WorkspaceStart} from './WorkspaceStart';
import {useWorkbenchState} from './workbench/useWorkbenchState';
import {useWorkspaceModel} from './workbench/useWorkspaceModel';
import {useEditOperations} from './workbench/useEditOperations';
import {useWorkspaceActions} from './workbench/useWorkspaceActions';
import {Suspense, lazy} from 'react';

// Start the module graph alongside home and project discovery. The picker
// stays mounted while the editor loads. No click or hover starts this work.
const workbench = import('./workbench/Workbench');
const Editor = lazy(() => workbench);

function App() {
  const state = useWorkbenchState();
  const model = useWorkspaceModel(state);
  const edits = useEditOperations(state, model);
  const actions = useWorkspaceActions(state, model, edits);
  if (state.session.startPage) {
    const {openProjectFromStart, newProjectFromStart, importWorkspaceFromStart} = actions.navigation;
    return <WorkspaceStart onOpenProject={openProjectFromStart} onNewProject={newProjectFromStart}
      onImportWorkspace={importWorkspaceFromStart}/>;
  }
  return <Suspense fallback={<main role="status">正在打开项目…</main>}>
    <Editor {...{state, model, edits, actions}}/>
  </Suspense>;
}

export {App};
export default App;
