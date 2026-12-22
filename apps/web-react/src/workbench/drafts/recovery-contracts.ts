import type {prepareEditRecovery} from '../../edit-recovery';
import type {ProjectService} from '../../project-service';

// Recovery may adopt only a reply for which the captured editor still owns the input.
export type RecoveryPlan = ReturnType<typeof prepareEditRecovery>;
export type RecoveredEdit = Awaited<ReturnType<ProjectService['recoverEditOutcome']>>;
