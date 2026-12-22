import {useSessionRevision} from '../../useSessionRevision';
import {useLayoutEffect, useState} from 'react';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {Availability} from './createAvailability';
import type {Navigation} from './createNavigation';

type Inputs =
  Pick<WorkbenchState, 'session' | 'layers' | 'live'> &
  Pick<WorkspaceModel, 'authoredScene' | 'history'> &
  {availability: Availability; navigation: Navigation};

export function useSessionSync({
  session: {projectSessionId, startPage, setExternalRevision, setServiceUnavailable},
  layers: {layerActivity},
  live: {livePendingRef},
  authoredScene: {projectRevision},
  history: {projectService, historyOutcome, writingWorkspace},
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
