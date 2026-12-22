import type {Feedback} from '../project/useFeedbackState';
import type {Research} from '../context/useResearchState';
import type {Session} from '../project/useSessionState';

type Inputs = {
  feedback: Feedback; research: Research; session: Session;
};

export function Notice({
  feedback: {notice, setNotice},
  research: {restoreWriting, queuedRestoreChoice},
  session: {draftSession},
}: Inputs){
  return <>
    {notice&&!restoreWriting&&queuedRestoreChoice?.session!==draftSession&&<div className="toast" role="status" onClick={()=>setNotice('')}>{notice}</div>}
  </>;
}
