import {useLayoutEffect, useRef, useState} from 'react';
import type {SourceFileState} from '../../SourceTextInput';
import type {Session} from '../project/useSessionState';
import type {Transitions} from '../navigation/useTransitionsState';

export function useSourcesState({session, transitions}: {session: Session; transitions: Transitions}) {
  const {draftSession} = session;
  const {mode} = transitions;
  const [sourceTitle, setSourceTitle] = useState(''),
    [sourceUri, setSourceUri] = useState(''),
    [sourceText, setSourceText] = useState('');
  const [recentSource, setRecentSource] = useState<{session: string; id: string}>();
  const newSourceOpen = recentSource?.session === draftSession ? recentSource.id : undefined;
  const sourceComposer = useRef<HTMLDetailsElement>(null);
  const catalogEntry = useRef<HTMLDetailsElement>(null);
  const sourceFileRead = useRef(0);
  const [sourceFile, setSourceFile] = useState<SourceFileState>();
  const [editingSource, setEditingSource] = useState<{id: string; locator: 'url' | 'uri' | 'archive_id'}>();
  useLayoutEffect(() => {
    const form = sourceComposer.current;
    if (mode === 'source' && form && editingSource?.id) {
      form.open = true;
      if (catalogEntry.current) catalogEntry.current.open = true;
      form.scrollIntoView({block: 'nearest'});
    }
  }, [mode, editingSource]);
  const editingSourceRef = useRef(editingSource);
  editingSourceRef.current = editingSource;
  const sourceImport = useRef<HTMLTextAreaElement>(null);
  const createSourceButton = useRef<HTMLButtonElement>(null);

  return {
    sourceTitle, setSourceTitle, sourceUri, setSourceUri, sourceText, setSourceText, recentSource,
    setRecentSource, newSourceOpen, sourceComposer, catalogEntry, sourceFileRead, sourceFile, setSourceFile,
    editingSource, setEditingSource, editingSourceRef, sourceImport, createSourceButton
  };
}
