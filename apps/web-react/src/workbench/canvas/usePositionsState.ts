import type {BatchPositionGroup, LivePositionGroup} from '../../edit-request';
import {useRef, useState} from 'react';

export function usePositionsState() {
  const [positionHistoryDraft, setPositionHistoryDraft] = useState(false);
  const [, setBatchPositionDraftRevision] = useState(0);
  const [positionDisplayId, setPositionDisplayId] = useState<string>();
  const [placingPosition, setPlacingPosition] = useState(false);
  const [batchPositionExpanded, setBatchPositionOpen] = useState(false);
  const [batchOffsetX, setBatchOffsetX] = useState(''),
    [batchOffsetY, setBatchOffsetY] = useState('');
  const batchPositionGroup = useRef<BatchPositionGroup | undefined>(undefined);
  const blockedPositionGroups = useRef(new Map<string, BatchPositionGroup>()),
    recoveredPositionGroups = useRef(new Map<string, BatchPositionGroup>());
  const livePositionGroups = useRef(new Map<string, LivePositionGroup>());

  return {
    positionHistoryDraft,
    setPositionHistoryDraft,
    setBatchPositionDraftRevision,
    positionDisplayId,
    setPositionDisplayId,
    placingPosition,
    setPlacingPosition,
    batchPositionExpanded,
    setBatchPositionOpen,
    batchOffsetX,
    setBatchOffsetX,
    batchOffsetY,
    setBatchOffsetY,
    batchPositionGroup,
    blockedPositionGroups,
    recoveredPositionGroups,
    livePositionGroups,
  };
}
