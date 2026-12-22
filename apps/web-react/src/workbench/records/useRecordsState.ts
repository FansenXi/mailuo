import {useRef, useState} from 'react';
import type {RecordEntity} from '../../../../../packages/core-model/src/index.js';

export function useRecordsState() {
  const [typeId, setTypeId] = useState(''),
    [values, setValues] = useState<Record<string, string>>({});
  const typeIdRef = useRef(typeId);
  typeIdRef.current = typeId;
  const [recordDraftTarget, setRecordDraftTarget] = useState<{session: string; record: RecordEntity; values: Record<string, string>}>();
  const recordDraftTargetRef = useRef(recordDraftTarget);
  recordDraftTargetRef.current = recordDraftTarget;
  /** Unsaved shared-record text survives temporary layer navigation until it is saved or discarded. */
  const focusDraftCache = useRef(
    new Map<string, {session: string; record: RecordEntity; values: Record<string, string>; dirtyBase: boolean}>(),
  );
  const focusDraftKey = (session: string, recordId: string) => JSON.stringify([session, recordId]);
  const preserveRecoveredRecordDraft = useRef<{session: string; id: string} | undefined>(undefined);
  const firstNodeName = useRef<HTMLInputElement>(null);
  const createRecordButton = useRef<HTMLButtonElement>(null);

  return {
    typeId,
    setTypeId,
    values,
    setValues,
    typeIdRef,
    recordDraftTarget,
    setRecordDraftTarget,
    recordDraftTargetRef,
    focusDraftCache,
    focusDraftKey,
    preserveRecoveredRecordDraft,
    firstNodeName,
    createRecordButton,
  };
}
