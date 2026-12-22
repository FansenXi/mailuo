import type {SearchBatchOption} from '../../edit-request';

export const batchDraftKey = (session: string, viewId: string, options: SearchBatchOption[]) =>
  JSON.stringify([
    session,
    viewId,
    options
      .map((option) => [option.key, [...option.recordIds].sort()])
      .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))),
  ]);
