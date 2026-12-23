import {useEffect, useRef, useState} from 'react';
import {draftNeedsDecision, type EditorDraftIntent, type EditorDraftOwner} from '../../editor-draft-coordinator';

export function useDraftsState() {
  const [editorDraftDirtyBase, setEditorDraftDirty] = useState(false),
    [editorDraftRevision, setEditorDraftRevision] = useState(0),
    draftClock = useRef(0);
  const [literatureDrafts, setLiteratureDrafts] = useState<Record<string, string>>({});
  const [confirmedLiterature, setConfirmedLiterature] = useState<Record<string, string>>({});
  const literatureDraftsRef = useRef<Record<string, string>>({}),
    editorDraftDirtyBaseRef = useRef(false);
  const hasLiteratureDraft = Object.values(literatureDrafts).some((value) => !!value.trim());
  const editorDraftDirty = editorDraftDirtyBase || hasLiteratureDraft;
  const editorDraftDirtyRef = useRef(false);
  function syncEditorDraftDirty() {
    editorDraftDirtyRef.current =
      editorDraftDirtyBaseRef.current || Object.values(literatureDraftsRef.current).some((value) => !!value.trim());
  }
  // A queued style edit publishes a single property, so later style input can
  // coexist with it. File choices and other operations still watch every draft.
  const lastNonStyleDraft = useRef(0);
  function advanceDraftClock() {
    setEditorDraftRevision(++draftClock.current);
  }
  // A local editor already owns its input and rerenders itself. The draft
  // clock must still invalidate in-flight file and style operations, but
  // only shared field/schema changes need to wake the workbench subscribers.
  function touchLocalDraft() {
    lastNonStyleDraft.current = ++draftClock.current;
  }
  function touchEditorDraft() {
    touchLocalDraft();
    setEditorDraftRevision(draftClock.current);
  }
  function markEditorDraft() {
    touchEditorDraft();
    editorDraftDirtyBaseRef.current = true;
    syncEditorDraftDirty();
    setEditorDraftDirty(true);
  }
  function clearLiteratureDrafts() {
    literatureDraftsRef.current = {};
    syncEditorDraftDirty();
    setLiteratureDrafts({});
    touchEditorDraft();
  }
  function changeLiteratureDraft(key: string, value: string) {
    const next = {...literatureDraftsRef.current};
    if (value) next[key] = value;
    else delete next[key];
    literatureDraftsRef.current = next;
    syncEditorDraftDirty();
    setLiteratureDrafts(next);
    touchEditorDraft();
  }
  const [pendingDraftAction, setPendingDraftAction] = useState<{intent: EditorDraftIntent; action: () => void} | undefined>();
  const continueDraft = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (pendingDraftAction) continueDraft.current?.focus();
  }, [pendingDraftAction]);
  function requestDraftAction(owner: EditorDraftOwner | undefined, dirty: boolean, intent: EditorDraftIntent, action: () => void) {
    if (draftNeedsDecision(owner, dirty, intent)) {
      setPendingDraftAction({intent, action});
      return false;
    }
    action();
    return true;
  }

  return {
    setEditorDraftDirty,
    editorDraftRevision,
    draftClock,
    literatureDrafts,
    confirmedLiterature,
    setConfirmedLiterature,
    literatureDraftsRef,
    editorDraftDirtyBaseRef,
    editorDraftDirty,
    editorDraftDirtyRef,
    syncEditorDraftDirty,
    lastNonStyleDraft,
    advanceDraftClock,
    touchLocalDraft,
    touchEditorDraft,
    markEditorDraft,
    clearLiteratureDrafts,
    changeLiteratureDraft,
    pendingDraftAction,
    setPendingDraftAction,
    continueDraft,
    requestDraftAction,
  };
}
