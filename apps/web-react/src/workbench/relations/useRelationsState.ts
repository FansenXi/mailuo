import {useRef, useState} from 'react';
import type {RelationEntity} from '../../../../../packages/core-model/src/index.js';
import type {Workspace} from '../../workspace';
import type {RelationChoiceState} from '../../useCanvasTools';
import type {SemanticDraft} from '../../SemanticEditor';
import type {ParticipantReviewState} from './participant-review';

export function useRelationsState() {
  const [relationType, setRelationType] = useState(''),
    [relRoles, setRelRoles] = useState<Record<string, string[]>>({}),
    [relationValues, setRelationValues] = useState<Record<string, string>>({});
  const relationTypeRef = useRef(relationType);
  relationTypeRef.current = relationType;
  const [activeRelationRole, setActiveRelationRole] = useState<string | null>(null);
  const [relationError, setRelationError] = useState('');
  const [relationParticipantNotice, setRelationParticipantNotice] = useState('');
  const [relationDisplayChoices, setRelationDisplayChoices] = useState<Record<string, string>>({});
  const [semanticDraft, setSemanticDraft] = useState<SemanticDraft & {workspace: Workspace; choice?: RelationChoiceState}>();
  const [editingRelation, setEditingRelation] = useState<RelationEntity>();
  const editingRelationRef = useRef(editingRelation);
  editingRelationRef.current = editingRelation;
  const [participantReview, renderParticipantReview] = useState<ParticipantReviewState>();
  const activeParticipantReview = useRef<ParticipantReviewState | undefined>(undefined);
  function setParticipantReview(next: ParticipantReviewState | undefined) {
    activeParticipantReview.current = next;
    renderParticipantReview(next);
  }
  const [savingRelation, setSavingRelation] = useState(false);
  const savingRelationRef = useRef(false);

  return {
    relationType,
    setRelationType,
    relRoles,
    setRelRoles,
    relationValues,
    setRelationValues,
    relationTypeRef,
    activeRelationRole,
    setActiveRelationRole,
    relationError,
    setRelationError,
    relationParticipantNotice,
    setRelationParticipantNotice,
    relationDisplayChoices,
    setRelationDisplayChoices,
    semanticDraft,
    setSemanticDraft,
    editingRelation,
    setEditingRelation,
    editingRelationRef,
    participantReview,
    activeParticipantReview,
    setParticipantReview,
    savingRelation,
    setSavingRelation,
    savingRelationRef,
  };
}
