import './workbench/styles';
import {WorkspaceStart} from './WorkspaceStart';
import {useWorkbenchState} from './workbench/useWorkbenchState';
import {useWorkspaceModel} from './workbench/useWorkspaceModel';
import {useEditOperations} from './workbench/useEditOperations';
import {useWorkspaceActions} from './workbench/useWorkspaceActions';
import {Suspense, use, type ComponentProps} from 'react';

// Start the module graph alongside home and project discovery. The picker
// stays mounted while the editor loads. No click or hover starts this work.
type Workbench = typeof import('./workbench/Workbench').default;
let loaded: Workbench | undefined;
const ready = import('./workbench/Workbench').then(module => loaded = module.default);

function Editor(props: ComponentProps<Workbench>) {
  // A lazy component first observes its Promise at mount, even if the module
  // has already evaluated. Only suspend when the user beats the import.
  const View = loaded ?? use(ready);
  return <View {...props}/>;
}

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
