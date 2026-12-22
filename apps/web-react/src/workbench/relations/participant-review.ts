import type {RelationEntity} from '../../../../../packages/core-model/src/index.js';
import type {Workspace} from '../../workspace';
import type {ProjectParticipantPreview} from '../../project-service';

export type ParticipantReviewState = {
  workspace: Workspace;
  key: string;
  draftRevision: number;
  draft: RelationEntity;
  plan: ProjectParticipantPreview;
  choices: Record<string, string>;
  saving?: boolean;
  error?: string;
};
