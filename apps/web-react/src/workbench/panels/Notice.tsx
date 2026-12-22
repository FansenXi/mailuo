import type {WorkbenchState} from '../useWorkbenchState';

type Inputs =
  Pick<WorkbenchState, 'feedback' | 'research' | 'session'>;

export function Notice({
  feedback: {notice, setNotice},
  research: {restoreWriting, queuedRestoreChoice},
  session: {draftSession},
}: Inputs) {
  return (
    <>
      {notice && !restoreWriting && queuedRestoreChoice?.session !== draftSession && (
        <div className="toast" role="status" onClick={() => setNotice('')}>
          {notice}
        </div>
      )}
    </>
  );
}
