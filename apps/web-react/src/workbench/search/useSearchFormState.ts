import type {SearchBatchGroup} from '../../edit-request';
import {useRef, useState} from 'react';
import type {ReadingDock, TemporaryReveal} from '../reading/visit-types';

export function useSearchFormState() {
  const [relationsOnly, setRelationsOnly] = useState(false);
  const [searchPicked, setSearchPicked] = useState<string[]>([]);
  const [batchFieldKeys, setBatchFieldKeys] = useState<string[]>([]),
    [batchFieldRaw, setBatchFieldRaw] = useState('');
  const [activeBatch, setActiveBatch] = useState<SearchBatchGroup>();
  const activeBatchRef = useRef(activeBatch);
  activeBatchRef.current = activeBatch;
  const searchBatchGroup = useRef<SearchBatchGroup | undefined>(undefined);
  const recoveredBatchGroup = useRef<SearchBatchGroup | undefined>(undefined);
  const batchGroups = useRef(new Map<string, SearchBatchGroup>());
  const knowledgeSearch = useRef<HTMLInputElement>(null),
    focusSearchOnOpen = useRef(false);
  const [search, setSearch] = useState('');
  const lookupOrigin = useRef<{viewScope: string; renderId?: string; dock: ReadingDock} | undefined>(undefined);
  const currentSearch = useRef(search);
  currentSearch.current = search;
  const [pendingSearchEnter, setPendingSearchEnter] = useState<{
    query: string;
    session: string;
    viewId: string;
    recordId: string;
    intent: number;
    displayIds?: string[];
    requireUnique?: boolean;
  }>();
  const [reveal, setReveal] = useState<TemporaryReveal>();
  const pendingRevealRestore = useRef<TemporaryReveal | undefined>(undefined);
  const pendingRevealFocus = useRef<string | undefined>(undefined);

  return {
    relationsOnly,
    setRelationsOnly,
    searchPicked,
    setSearchPicked,
    batchFieldKeys,
    setBatchFieldKeys,
    batchFieldRaw,
    setBatchFieldRaw,
    activeBatch,
    setActiveBatch,
    activeBatchRef,
    searchBatchGroup,
    recoveredBatchGroup,
    batchGroups,
    knowledgeSearch,
    focusSearchOnOpen,
    search,
    setSearch,
    lookupOrigin,
    currentSearch,
    pendingSearchEnter,
    setPendingSearchEnter,
    reveal,
    setReveal,
    pendingRevealRestore,
    pendingRevealFocus,
  };
}
