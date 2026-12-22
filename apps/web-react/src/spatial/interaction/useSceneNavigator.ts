import {useEffect, useMemo, useRef} from 'react';
import type {SpatialCanvasProps} from '../contracts.js';
import {SpatialNavigator} from './navigation.js';
import type {CanvasAdapter} from './useCanvasAdapter.js';
import type {CameraState} from './useCameraState.js';
import type {CanvasSession} from './useCanvasSession.js';

type Inputs = {
  canvasAdapter: CanvasAdapter;
  cameraState: CameraState;
  canvasSession: CanvasSession;
};

export function useSceneNavigator(props: SpatialCanvasProps, {
  canvasAdapter: {adapter},
  cameraState: {detailLevelRef, overviewLevelRef, rigRef, motionRef},
  canvasSession: {adapterRef, propsRef, runtimeRef},
}: Inputs) {
  const detailLevel = useMemo(
    () => adapter.projection.layers.find((layer) => layer.semanticLevel === 'research')?.semanticLevel ?? 'research',
    [adapter],
  );
  const overviewLevel = useMemo(
    () => adapter.projection.layers.find((layer) => layer.semanticLevel === 'overview')?.semanticLevel ?? 'overview',
    [adapter],
  );
  detailLevelRef.current = detailLevel;
  overviewLevelRef.current = overviewLevel;

  const navigatorDeps = useMemo(
    () => ({
      getAdapter: () => adapterRef.current,
      getCameraState: () => rigRef.current?.getState() ?? null,
      getMotion: () => motionRef.current,
      getSelectedId: () => propsRef.current.selectedId,
      getViewId: () => propsRef.current.viewId,
      getRuntime: () => runtimeRef.current,
    }),
    [],
  );
  const ordinaryNavigator = useMemo(() => new SpatialNavigator(navigatorDeps), [navigatorDeps]);
  const temporaryNavigator = useMemo(() => new SpatialNavigator(navigatorDeps), [navigatorDeps, props.temporaryNavigation]);
  const navigator = props.temporaryNavigation ? temporaryNavigator : ordinaryNavigator;
  const priorEmphasisRef = useRef<Map<string, number> | null>(null);
  useEffect(() => {
    const emphasized = runtimeRef.current.emphasizedIds;
    if (props.temporaryNavigation) {
      priorEmphasisRef.current = new Map(emphasized);
      emphasized.clear();
    } else if (priorEmphasisRef.current) {
      emphasized.clear();
      for (const [id, weight] of priorEmphasisRef.current) emphasized.set(id, weight);
      priorEmphasisRef.current = null;
    }
  }, [props.temporaryNavigation]);

  return {overviewLevel, navigator};
}

export type SceneNavigator = ReturnType<typeof useSceneNavigator>;
