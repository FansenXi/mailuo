import type {Catalog} from '../project/useCatalogState';
import type {CatalogLabels} from '../records/useCatalogLabels';
import type {Records} from '../records/useRecordsState';

type Inputs = {
  catalog: Catalog; catalogLabels: CatalogLabels; records: Records;
};

export function createEmptyState({
  catalog: {snapshot},
  catalogLabels: {types},
  records: {recordDraftTarget},
}: Inputs){
  const empty=!!snapshot&&!snapshot.records.size;
  const emptyTitle=snapshot?.sources.size?'空白画布':'空工作区';
  const firstNodeForm=empty&&!types.length&&!recordDraftTarget;

  return {empty, emptyTitle, firstNodeForm};
}

export type EmptyState = ReturnType<typeof createEmptyState>;
