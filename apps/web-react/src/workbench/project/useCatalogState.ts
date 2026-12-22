import {createPanelReader} from '../../editor-panel-data';
import {useState} from 'react';
import {type Workspace} from '../../workspace';
import type {Session} from './useSessionState';

export function useCatalogState({session}: {session: Session}){
  const {ws} = session;
  const [readPanel]=useState(createPanelReader);
  const panelData=ws?readPanel(ws.editor):undefined;
  const wsSnapshot=panelData?.snapshot;
  function editorData(current:Workspace){return readPanel(current.editor);}
  const snapshot=wsSnapshot;

  return {panelData, wsSnapshot, editorData, snapshot};
}

export type Catalog = ReturnType<typeof useCatalogState>;
