import {sessionKey} from '../../useWorkspaceHistory';
import {useLayoutEffect, useReducer, useRef, useState} from 'react';
import {showWorkspaceStart, type Workspace} from '../../workspace';
import {watchEditResumeFocus} from '../../edit-resume-focus';

export function useSessionState() {
  const checkpointTarget = useRef(
    (() => {
      const query = new URLSearchParams(location.search),
        sessionId = query.get('project-session');
      return sessionId && query.has('checkpoint') ? {sessionId, id: query.get('checkpoint') ?? ''} : undefined;
    })(),
  );
  const [startPage, setStartPage] = useState(() => showWorkspaceStart());
  const resumeFocusGuard = useRef<ReturnType<typeof watchEditResumeFocus> | undefined>(undefined);
  const pendingResumeFocus = useRef<
    {scope: string; session: string; viewId: string; recordId: string; displayId: string; layerId: string; renderId: string} | undefined
  >(undefined);
  useLayoutEffect(() => {
    if (startPage || !new URL(window.location.href).searchParams.has('project-session')) return;
    const guard = watchEditResumeFocus();
    resumeFocusGuard.current = guard;
    return () => {
      guard.dispose();
      if (resumeFocusGuard.current === guard) resumeFocusGuard.current = undefined;
    };
  }, []);
  // Selecting a view keeps the edit clock. Installing edited data advances it before React paints.
  const [ws, setViewWorkspace] = useState<Workspace | null>(null);
  const [revision, setRevisionValue] = useState(0),
    revisionClock = useRef(0);
  const setRevision = (advance: (value: number) => number) => {
    revisionClock.current = advance(revisionClock.current);
    setRevisionValue(revisionClock.current);
  };
  const [workspaceCacheKey, setWorkspaceCacheKey] = useState('remote:pending'),
    cacheKeyRef = useRef('remote:pending');
  const [externalRevision, setExternalRevision] = useState(false),
    [serviceUnavailable, setServiceUnavailable] = useState(false);
  const [projectSessionId, setProjectSessionId] = useState<string>(),
    [projectReadOnly, setProjectReadOnly] = useState(false);
  const [readonlyCheckpointNotice, setReadonlyCheckpointNotice] = useState<string>();
  const projectWriteContext = useRef({sessionId: projectSessionId, readOnly: projectReadOnly});
  projectWriteContext.current = {sessionId: projectSessionId, readOnly: projectReadOnly};
  // The service owns file and draft state. A transfer can change it without
  // changing the workspace. Ordinary edits already render with the new value.
  const [, refreshFileState] = useReducer((epoch: number) => epoch + 1, 0);
  const latestWorkspace = useRef(ws);
  latestWorkspace.current = ws;
  const installWorkspace = (value: Workspace | null) => {
    latestWorkspace.current = value;
    setViewWorkspace(value);
    setRevision((previous) => previous + 1);
  };
  const currentSession = () => sessionKey(cacheKeyRef.current, projectWriteContext.current.sessionId);
  const draftSession = sessionKey(workspaceCacheKey, projectSessionId);
  const [startupError, setStartupError] = useState('');
  const importedDuringStartup = useRef(false);

  return {
    checkpointTarget,
    startPage,
    setStartPage,
    resumeFocusGuard,
    pendingResumeFocus,
    ws,
    setViewWorkspace,
    revision,
    revisionClock,
    workspaceCacheKey,
    setWorkspaceCacheKey,
    cacheKeyRef,
    externalRevision,
    setExternalRevision,
    serviceUnavailable,
    setServiceUnavailable,
    projectSessionId,
    setProjectSessionId,
    projectReadOnly,
    setProjectReadOnly,
    readonlyCheckpointNotice,
    setReadonlyCheckpointNotice,
    projectWriteContext,
    refreshFileState,
    latestWorkspace,
    installWorkspace,
    currentSession,
    draftSession,
    startupError,
    setStartupError,
    importedDuringStartup,
  };
}

export type Session = ReturnType<typeof useSessionState>;
