import {useSessionRevision} from '../../useSessionRevision';
import {useLayoutEffect, useState} from 'react';
import type {Session} from './useSessionState';
import type {AuthoredScene} from '../canvas/useAuthoredScene';
import type {History} from './useHistory';
import type {Layers} from '../layers/useLayersState';
import type {Live} from '../drafts/useLiveState';
import type {Availability} from './createAvailability';
import type {Navigation} from './createNavigation';

type Inputs = {
  session: Session; authoredScene: AuthoredScene; history: History; layers: Layers; live: Live;
  availability: Availability; navigation: Navigation;
};

export function useSessionSync({
  session: {projectSessionId, startPage, setExternalRevision, setServiceUnavailable},
  authoredScene: {projectRevision},
  history: {projectService, historyOutcome, writingWorkspace},
  layers: {layerActivity},
  live: {livePendingRef},
  availability: {canRefreshSession},
  navigation: {refreshProjectFromService},
}: Inputs){
  const [reviewId,setReviewId]=useState<string>();
  useLayoutEffect(()=>setReviewId(undefined),[projectSessionId,projectRevision]);
  useSessionRevision(projectService,{
    // Only the original request can resolve a lost reply.
    session:startPage||historyOutcome?undefined:projectSessionId,
    busy:()=>layerActivity.pending()||writingWorkspace.current||!!livePendingRef.current,
    canRefresh:canRefreshSession,refresh:refreshProjectFromService,
    onChange:setExternalRevision,onUnavailable:setServiceUnavailable,onReview:setReviewId,
  });

  return {reviewId, setReviewId};
}

export type SessionSync = ReturnType<typeof useSessionSync>;
