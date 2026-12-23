import {useMemo, useState} from 'react';
import type {Workspace} from '../../workspace';
import type {Session} from './useSessionState';
import {createWorkspaceCatalog} from './workspace-catalog';

export function useCatalogState({session}: {session: Session}) {
  const {ws} = session;
  const [catalog] = useState(createWorkspaceCatalog);
  const directory = useMemo(() => catalog.read(ws), [catalog, ws]);
  const panelData = ws ? catalog.readPanel(ws.editor) : undefined;
  const snapshot = panelData?.snapshot;
  function editorData(current: Workspace) {
    return catalog.readPanel(current.editor);
  }

  return {panelData, snapshot, editorData, directory, prepareCatalog: catalog.prepare};
}
