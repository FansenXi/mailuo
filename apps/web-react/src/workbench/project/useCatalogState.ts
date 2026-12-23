import {useMemo, useState} from 'react';
import type {Workspace} from '../../workspace';
import type {Session} from './useSessionState';
import {yieldCanvasTask} from '../../canvas-schedule';
import type {LiveInputCoordinator} from '../../live-input-coordinator';
import {CanvasSceneStore} from '../../canvas-scene-store';
import {createWorkspaceCatalog} from './workspace-catalog';

// A single publication owns its time slice across directory, geometry and
// frame preparation. If another input arrived during a yield, finish that
// gesture's paint before resuming. Each boundary can wait only once.
function createReadModels(inputs: LiveInputCoordinator) {
  async function resume() {
    await yieldCanvasTask();
    const frame = inputs.pendingInputFrame();
    if (frame) await frame;
  }
  const catalog = createWorkspaceCatalog(resume);
  const sceneStore = new CanvasSceneStore(undefined, resume);
  async function prepareCatalog(next: Workspace, prior: Workspace, started: number) {
    const slice = await catalog.prepare(next, prior, started);
    await sceneStore.stage(next, prior, catalog.readPanel(next.editor), slice);
  }
  return {catalog, sceneStore, prepareCatalog, yieldPublication: resume};
}

export function useCatalogState({session, inputs}: {session: Session; inputs: LiveInputCoordinator}) {
  const {ws} = session;
  const [{catalog, sceneStore, prepareCatalog, yieldPublication}] = useState(() => createReadModels(inputs));
  const directory = useMemo(() => catalog.read(ws), [catalog, ws]);
  const panelData = ws ? catalog.readPanel(ws.editor) : undefined;
  const snapshot = panelData?.snapshot;
  function editorData(current: Workspace) {
    return catalog.readPanel(current.editor);
  }

  return {panelData, snapshot, editorData, directory, prepareCatalog, yieldPublication, sceneStore};
}
