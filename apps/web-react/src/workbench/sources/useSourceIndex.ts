import {useMemo} from 'react';
import type {SourceVersionEntity} from '../../../../../packages/citation-engine/src/index.js';
import type {Sources} from './useSourcesState';
import type {Session} from '../project/useSessionState';
import type {Transitions} from '../navigation/useTransitionsState';
import type {Catalog} from '../project/useCatalogState';
import type {CatalogLabels} from '../records/useCatalogLabels';

type Inputs = {
  sources: Sources; session: Session; transitions: Transitions; catalog: Catalog; catalogLabels: CatalogLabels;
};

export function useSourceIndex({
  sources: {editingSource, recentSource},
  session: {draftSession},
  transitions: {mode},
  catalog: {snapshot},
  catalogLabels: {workspaceCitations},
}: Inputs){
  // Selecting a source owns both the metadata form and the catalog. Keep
  // the last import as a fallback only when no explicit selection exists.
  const catalogTarget=editingSource??(recentSource?.session===draftSession?recentSource:undefined);
  const sourceCatalog=useMemo(()=>{
    if(mode!=='source'||!snapshot)return [];
    const target=catalogTarget&&snapshot.sources.get(catalogTarget.id);
    const entries=target?[target]:[];
    for(const source of snapshot.sources.values())if(source!==target)entries.push(source);
    return entries;
  },[mode,snapshot?.sources,catalogTarget]);
  const catalogVersions=useMemo(()=>{
    const groups=new Map<string,SourceVersionEntity[]>();
    if(mode==='source'&&workspaceCitations?.evidence){
      for(const v of workspaceCitations.evidence.sourceVersions.values()){
        const versions=groups.get(v.sourceId);
        if(versions)versions.push(v);
        else groups.set(v.sourceId,[v]);
      }
    }
    return groups;
  },[mode,workspaceCitations?.evidence]);

  return {catalogTarget, sourceCatalog, catalogVersions};
}

export type SourceIndex = ReturnType<typeof useSourceIndex>;
