import {useLayoutEffect, useRef} from 'react';
import type {LabelRecord, SpatialCanvasProps} from '../contracts.js';
import type {AuthoredEdgeFieldHandle} from '../scene/AuthoredEdgeField.js';
import type {ScreenPositionEntry, ScreenPositionTable} from './label-contracts.js';

export function useOverlayTargets(props: SpatialCanvasProps) {
  const probeRef = useRef<
    ((x: number, y: number) => {renderId: string | null; blocked: boolean; lines: string[]; focusedLines: string[]}) | null
  >(null);
  const authoredEdgeRef = useRef<AuthoredEdgeFieldHandle | null>(null);
  const renderIdToEntityRef = useRef(new Map<string, string | undefined>());
  const screenPositionsRef = useRef<ScreenPositionTable>(new Map());
  const draggedTitle = useRef<ScreenPositionEntry | undefined>(undefined);
  useLayoutEffect(() => {
    draggedTitle.current = undefined;
  }, [props.viewScopeId, !!props.nodeDrag]);
  const labelsRef = useRef<Map<string, LabelRecord> | null>(null);
  labelsRef.current = props.adapter.labels;
  const visibleLabelsRef = useRef(0);

  return {
    probeRef, authoredEdgeRef, renderIdToEntityRef, screenPositionsRef, draggedTitle, labelsRef,
    visibleLabelsRef,
  };
}

export type OverlayTargets = ReturnType<typeof useOverlayTargets>;
