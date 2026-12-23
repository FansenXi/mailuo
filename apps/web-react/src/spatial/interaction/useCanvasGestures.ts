import {createCanvasPicker, FOREGROUND_OPACITY} from './canvas-picking.js';
import {createLayerProjector, projectToCanvas} from './canvas-projection.js';
import {useEffect, useRef} from 'react';
import type {Vec3} from '../../../../../packages/spatial-engine/src/index.js';
import type {CanvasNodeDrag, SpatialCanvasProps} from '../contracts.js';
import {PREVIEW_TRAVEL} from '../overhead-focus.js';
import {spaceZoomRatio, layerTravelFraction, rewindLayerTravel} from './space-zoom.js';
import {attachGestures} from './gestures.js';
import {wheelDeparture, type WheelReadingFrame} from '../../wheel-route.js';
import type {GestureHandle} from './gestures.js';
import {titleContainsPoint} from './label-placement.js';
import type {ScreenPositionEntry} from './label-contracts.js';
import {screenToLayer3D} from '../../canvas-node-coordinates.js';
import {isHitFocusEligible} from '../focus-layer.js';
import {readingOrbitLimits, readingStop} from '../pyramid.js';
import {layeredReading, spatialReading} from '../../preview-reading.js';
import {entityForRenderId} from './canvas-hit.js';
import type {CanvasSession} from './useCanvasSession.js';
import type {CameraState} from './useCameraState.js';
import type {OverlayTargets} from './useOverlayTargets.js';
import type {CanvasAdapter} from './useCanvasAdapter.js';

type Inputs = {
  canvasSession: CanvasSession;
  cameraState: CameraState;
  overlayTargets: OverlayTargets;
  canvasAdapter: CanvasAdapter;
};

export function useCanvasGestures(props: SpatialCanvasProps, {
  canvasSession: {containerRef, propsRef, adapterRef, runtimeRef},
  cameraState: {rigRef, motionRef, userInteractedRef, requestedRatio},
  overlayTargets: {screenPositionsRef, probeRef, draggedTitle, authoredEdgeRef, renderIdToEntityRef},
  canvasAdapter: {clearHover, publishHover},
}: Inputs) {
  const gesturesRef = useRef<GestureHandle | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const {resolveTap, hitFocusLayerId, focusPeer, focusEdgesAt, threadAt, relationHasFocusBranch, probe} = createCanvasPicker({
      container,
      propsRef,
      rigRef,
      adapterRef,
      runtimeRef,
      screenPositionsRef,
    });
    probeRef.current = probe;
    let lastTitle: {renderId: string; x: number; y: number} | undefined;
    let lastTap: string | null = null,
      dragDepth: number | undefined,
      dragLayer: {scale: number; originX: number; originY: number} | undefined;
    let preparedDrag: {recordId: string; renderId: string; depth: number; layerId: string; label?: ScreenPositionEntry} | undefined;
    let activeDrag: CanvasNodeDrag | undefined;
    let dragLabels: ScreenPositionEntry[] = [];
    const targetMarker = document.createElement('div');
    targetMarker.className = 'spatial-drag-target';
    targetMarker.hidden = true;
    container.appendChild(targetMarker);
    let target: {id: string; valid: boolean} | undefined;
    const clearTarget = () => {
      target = undefined;
      targetMarker.hidden = true;
    };
    const updateTarget = (point: {x: number; y: number}) => {
      const adapter = adapterRef.current,
        rig = rigRef.current,
        source = preparedDrag?.renderId;
      if (!activeDrag?.targeting() || !adapter || !rig || !source) {
        clearTarget();
        return;
      }
      let found: {id: string; x: number; y: number; width: number; height: number; priority: number} | undefined;
      for (const label of dragLabels) {
        if (
          label.renderId === source ||
          !label.visible ||
          label.kind !== 'record' ||
          point.x < label.x ||
          point.x > label.x + label.width ||
          point.y < label.y ||
          point.y > label.y + label.height
        )
          continue;
        if (!found || label.priority > found.priority)
          found = {id: label.renderId, x: label.x, y: label.y, width: label.width, height: label.height, priority: label.priority};
      }
      if (!found) {
        let best = 9 * 9;
        const projected = {x: 0, y: 0, ndcZ: 0, visible: false};
        const width = container.clientWidth,
          height = container.clientHeight;
        for (const node of adapter.projection.nodes) {
          if (node.renderId === source || node.kind !== 'record') continue;
          const frame = runtimeRef.current.frames.get(node.renderId);
          if (!frame || !frame.visible || frame.opacity < FOREGROUND_OPACITY) continue;
          const pointOnScreen = projectToCanvas(rig.camera, frame.position, width, height, projected);
          if (!pointOnScreen || pointOnScreen.ndcZ > 1 || pointOnScreen.ndcZ < -1) continue;
          const {x, y} = pointOnScreen;
          const distance = (x - point.x) ** 2 + (y - point.y) ** 2;
          if (distance < best) {
            best = distance;
            found = {id: node.renderId, x: x - 11, y: y - 11, width: 22, height: 22, priority: 0};
          }
        }
      }
      if (!found) {
        clearTarget();
        return;
      }
      const valid = activeDrag.canDrop(found.id);
      target = {id: found.id, valid};
      targetMarker.hidden = false;
      targetMarker.dataset.valid = String(valid);
      const name = adapter.labels.get(found.id)?.label ?? '此主题';
      targetMarker.dataset.message = valid ? `松开移到「${name}」下` : `不能移到「${name}」下`;
      Object.assign(targetMarker.style, {
        left: `${found.x}px`,
        top: `${found.y}px`,
        width: `${found.width}px`,
        height: `${found.height}px`,
      });
    };
    // Per-layer local↔world transform: each author layer carries its own scale and world XY origin
    // (see authored-scale.ts). A node on layer L maps local p to world (originX + p.x·scale, originY − p.y·scale, depth),
    // so the inverse is p.x=(world.x−originX)/scale, p.y=(originY−world.y)/scale. Layers without an
    // authored transform fall back to the global unit scale around the world origin.
    const layerTransformOf = (layerId: string | undefined) => {
      const adapter = adapterRef.current;
      const layer = adapter?.projection.layers.find((candidate) => candidate.id === layerId);
      return {
        scale: layer?.localScale ?? adapter?.spatialConfig.unitScale ?? 1,
        originX: layer?.origin?.x ?? 0,
        originY: layer?.origin?.y ?? 0,
      };
    };
    const projectOntoLayer = createLayerProjector(container);
    const onDragPlane = (point: {x: number; y: number}) => {
      const rig = rigRef.current;
      if (!rig || !adapterRef.current || dragDepth === undefined || !dragLayer) return null;
      return projectOntoLayer(rig.camera, point, dragDepth, dragLayer);
    };
    const releaseTitle = () => {
      if (!draggedTitle.current) return;
      draggedTitle.current = undefined;
      runtimeRef.current.requestFrame();
    };
    const tap = (point: {x: number; y: number}, double = false, additive = false) => {
      releaseTitle();
      const current = propsRef.current;
      if (current.placement) {
        const {placement} = current;
        const adapter = adapterRef.current,
          rig = rigRef.current;
        const node = adapter?.projection.nodes.find((candidate) =>
          placement.renderId
            ? candidate.renderId === placement.renderId
            : candidate.entityId === placement.recordId && candidate.semanticLevel === 0,
        );
        if (!adapter || !rig || !node) {
          placement.onPlace(null);
          return;
        }
        placement.onPlace(projectOntoLayer(rig.camera, point, node.position[2], layerTransformOf(node.layerId)));
        lastTap = null;
        return;
      }
      const hit = resolveTap(point);
      // Selection can move a title before the second pointer-up. Keep the
      // first title when it moved away from a stationary double click. A
      // different marker still owns its own click, however close it is.
      const previous = lastTitle;
      lastTitle = undefined;
      const hitId =
        hit.renderId ??
        (double &&
        previous &&
        previous.renderId === current.selectedNodeRenderId &&
        Math.hypot(previous.x - point.x, previous.y - point.y) <= 4
          ? previous.renderId
          : null);
      const relationHits = focusEdgesAt(point, current.relationIds);
      const target = !additive && hitId === hit.renderId && threadAt(point, hit, relationHits);
      if (target) {
        lastTap = null;
        current.onReadingLink?.(target);
        return;
      }
      if (current.blankCreation && !hitId && !hit.blocked) {
        // A relation line is a real primitive: if one is under the pointer it must decide the
        // gesture. A background-only line swallows the click instead of creating a node through it.
        if (!relationHits.raw.length) {
          const rig = rigRef.current,
            adapter = adapterRef.current,
            rect = container.getBoundingClientRect();
          const transform = layerTransformOf(current.blankCreation.layerId);
          const position =
            rig && adapter
              ? screenToLayer3D({
                  client: {x: rect.left + point.x, y: rect.top + point.y},
                  rect,
                  camera: rig.camera,
                  layer: {
                    depth: current.blankCreation.depth,
                    origin: {x: transform.originX, y: transform.originY},
                    unitScale: transform.scale,
                  },
                })
              : null;
          const depth = current.blankCreation.depth;
          const world: Vec3 | undefined = position
            ? [transform.originX + position.x * transform.scale, transform.originY - position.y * transform.scale, depth]
            : undefined;
          current.blankCreation.onPlace(
            position,
            point,
            world
              ? () => {
                  const screen = rigRef.current?.projectToScreen(world);
                  return screen && screen.ndcZ > -1 && screen.ndcZ < 1 ? {x: screen.x, y: screen.y} : null;
                }
              : undefined,
          );
          lastTap = null;
          return;
        }
        if (!relationHits.focused.length) {
          lastTap = null;
          return;
        }
      }
      if (!hitId && hit.blocked) {
        lastTap = null;
        return;
      }
      // Authored hubs are keyed by view and display. Clicking the junction chooses that display
      // even if a line from another layer projects to the same spot.
      const semanticHub = hitId ? adapterRef.current?.semanticGeometry?.displays.get(hitId) : undefined;
      if (semanticHub && current.onSelectRelation && !current.suppressDoubleSelectNavigation) {
        const segment = authoredEdgeRef.current?.pickGeometry().find((line) => semanticHub.segments.has(line.renderId));
        if (segment) {
          current.onSelectRelation(segment.relationId, point.x / Math.max(1, container.clientWidth), [
            {relationId: segment.relationId, renderId: segment.renderId, distanceSquared: 0},
          ]);
          lastTap = hitId;
          return;
        }
      }
      const aggregate = hitId && adapterRef.current?.projection.nodes.find((node) => node.renderId === hitId)?.kind === 'aggregate';
      if (hitId && !hitId.startsWith('relation-hub:') && !aggregate) {
        const entity = entityForRenderId(hitId, renderIdToEntityRef.current);
        const label = screenPositionsRef.current.get(hitId);
        if (label?.visible && titleContainsPoint(label, point, !!current.blankCreation)) lastTitle = {renderId: hitId, ...point};
        const center = double && hitId === lastTap && !current.suppressDoubleSelectNavigation;
        current.onSelect(entity ?? null, hitId, additive, center);
      } else if (current.onSelectRelation && !current.suppressDoubleSelectNavigation) {
        const hub = hitId?.startsWith('relation-hub:') ? hitId.slice('relation-hub:'.length) : undefined;
        const hubAllowed = !!hub && current.relationIds?.has(hub) === true && relationHasFocusBranch(hub);
        const lines = hubAllowed ? undefined : relationHits.focused;
        const relation = hubAllowed ? hub : lines?.[0]?.relationId;
        if (relation) current.onSelectRelation(relation, point.x / Math.max(1, container.clientWidth), lines);
        else if (!hit.blocked) current.onSelect(null, undefined, additive);
      } else if (!hit.blocked) current.onSelect(null, undefined, additive);
      lastTap = hitId;
    };
    let departure: WheelReadingFrame | undefined;
    const handle = attachGestures(container, {
      getMotion: () => motionRef.current,
      callbacks: {
        zoom: (factor, anchor, wheelAt) => {
          userInteractedRef.current = true;
          const rig = rigRef.current,
            current = propsRef.current;
          const displayId = current.onLayerZoomInput ? current.readingContext?.subjectRenderId : undefined;
          const space = spatialReading(current.readingContext?.scope) && displayId;
          const before = requestedRatio.current;
          // Focus, distance input and restoring a camera all end input magnification.
          // Wheel and pinch both accumulate the same spatial layer step.
          departure =
            rig && displayId && (wheelAt !== undefined || space)
              ? wheelDeparture(
                  rig.isInputMagnification() ? departure : undefined,
                  {
                    viewScope: current.viewScopeId ?? current.viewId,
                    displayId,
                    direction: factor < 1 ? 'enter' : 'exit',
                    at: wheelAt ?? performance.now(),
                    camera: rig.getState(),
                  },
                  rig.isZoomSettled(),
                  space ? before : undefined,
                )
              : undefined;
          requestedRatio.current = space ? spaceZoomRatio(before, factor) : 1;
          const reading = current.readingContext;
          const destination =
            space && reading && layeredReading(reading.scope) && (factor < 1 ? reading.nextRenderId : reading.upRenderId);
          const scene = adapterRef.current;
          const stop = destination && scene?.projection.nodes.find((node) => node.renderId === destination);
          const reversing =
            space && reading?.scope === 'overhead' && (before > 1 ? reading.nextRenderId : reading.upRenderId)
              ? rewindLayerTravel(before, factor)
              : undefined;
          if (reversing && scene?.readingPlanes && reading) {
            requestedRatio.current = reversing.ratio;
            rig?.approachReadingStop(readingStop(scene.readingPlanes, reading.layerId), reversing.fraction);
          } else if (stop && scene?.readingPlanes) {
            // The overhead preview stays on the visible rim until the
            // navigation threshold commits the dive and changes selection.
            const range = reading?.scope === 'overhead' ? PREVIEW_TRAVEL : 1;
            rig?.approachReadingStop(
              readingStop(scene.readingPlanes, stop.layerId),
              layerTravelFraction(before, requestedRatio.current, range),
            );
          } else rig?.zoomAt(factor, anchor);
          current.onLayerZoomInput?.(factor, anchor, departure?.camera, space ? requestedRatio.current : undefined);
        },
        pan: (dx, dy) => {
          requestedRatio.current = 1;
          userInteractedRef.current = true;
          rigRef.current?.panBy(dx, dy);
        },
        orbit: (dx, dy) => {
          requestedRatio.current = 1;
          userInteractedRef.current = true;
          const rig = rigRef.current,
            planes = adapterRef.current?.readingPlanes;
          rig?.orbitBy(
            dx,
            dy,
            planes ? readingOrbitLimits(planes, propsRef.current.readingContext?.layerId, rig.camera.aspect) : undefined,
          );
        },
        interrupt: () => {
          rigRef.current?.interrupt();
        },
        prepareNodeDrag: (point, _pointerType, modifiers) => {
          preparedDrag = undefined;
          releaseTitle();
          if (modifiers.additive) return false;
          const drag = propsRef.current.nodeDrag,
            hit = drag && resolveTap(point);
          const renderId = hit ? hit.renderId : null;
          const node = renderId ? adapterRef.current?.projection.nodes.find((candidate) => candidate.renderId === renderId) : undefined;
          const frame = renderId ? runtimeRef.current.frames.get(renderId) : undefined;
          if (!drag || !renderId || !node?.entityId || node.kind !== 'record' || !frame || !drag.canBegin(node.entityId, renderId))
            return false;
          const label = screenPositionsRef.current.get(renderId);
          preparedDrag = {
            recordId: node.entityId,
            renderId,
            depth: frame.position[2],
            layerId: node.layerId,
            label:
              label?.visible &&
              point.x >= label.x &&
              point.x <= label.x + label.width &&
              point.y >= label.y &&
              point.y <= label.y + label.height
                ? label
                : undefined,
          };
          return true;
        },
        beginNodeDrag: (point) => {
          const candidate = preparedDrag,
            drag = propsRef.current.nodeDrag;
          if (!candidate || !drag || !drag.canBegin(candidate.recordId, candidate.renderId)) return false;
          dragDepth = candidate.depth;
          dragLayer = layerTransformOf(candidate.layerId);
          const position = onDragPlane(point);
          if (!position || !drag.begin(candidate.recordId, candidate.renderId, position)) {
            dragDepth = undefined;
            dragLayer = undefined;
            return false;
          }
          activeDrag = drag;
          dragLabels = [...screenPositionsRef.current.values()].map((label) => ({...label}));
          if (candidate.label) draggedTitle.current = candidate.label;
          return true;
        },
        moveNodeDrag: (point) => {
          const position = onDragPlane(point);
          if (position) activeDrag?.move(position);
          updateTarget(point);
        },
        endNodeDrag: (commit) => {
          const drop = target ? (target.valid ? target.id : null) : undefined;
          clearTarget();
          if (!commit || drop !== undefined) releaseTitle();
          dragDepth = undefined;
          dragLayer = undefined;
          activeDrag?.end(commit, drop);
          activeDrag = undefined;
          preparedDrag = undefined;
          dragLabels = [];
        },
        tap: (point, _pointerType, modifiers) => tap(point, false, modifiers.additive),
        doubleTap: (point) => tap(point, true),
        onGestureState: (kind) => {
          departure = undefined;
          container.dataset.gesture = kind;
        },
      },
    });
    // A newly published projection can temporarily make the canvas inert.
    // Browsers send pointerleave even for a stationary mouse in that case.
    // Only a real departure from the canvas should unpin the last title.
    const leaveCanvas = (event: PointerEvent) => {
      if (!draggedTitle.current || event.buttons) return;
      const rect = container.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientY < rect.top || event.clientX >= rect.right || event.clientY >= rect.bottom)
        releaseTitle();
    };
    // Hover and tap use one ordered hit test. A second mesh-only picker would
    // continually clear a highlighted thread or caption between pointer moves.
    const creationLineTarget = (point: {x: number; y: number}, ids: SpatialCanvasProps['relationIds']) => {
      const edges = focusEdgesAt(point, ids);
      return edges.focused.length ? 'existing' : edges.raw.length ? 'blocked' : undefined;
    };
    const hover = (event: PointerEvent) => {
      const current = propsRef.current,
        adapter = adapterRef.current;
      // Keep a title available for the next pickup at release, even
      // while the service is committing the previous drag. An ordinary
      // pointer move off the title restores normal edge avoidance.
      if (draggedTitle.current && !event.buttons) {
        const label = screenPositionsRef.current.get(draggedTitle.current.renderId);
        const rect = container.getBoundingClientRect(),
          x = event.clientX - rect.left,
          y = event.clientY - rect.top;
        if (!label?.visible || x < label.x || x > label.x + label.width || y < label.y || y > label.y + label.height) releaseTitle();
      }
      // Crossing onto a role button must not make that very button disappear.
      const button = (event.target as Element).closest<HTMLButtonElement>('button[data-authored-edge-label]');
      if (button && current.readingContext?.scope === 'focus') {
        runtimeRef.current.setHoveredBranch(button.dataset.authoredEdgeLabel ?? null);
        return;
      }
      if (
        !adapter ||
        event.buttons ||
        event.pointerType === 'touch' ||
        current.nodeDrag?.tool === 'move' ||
        current.placement ||
        (current.suppressDoubleSelectNavigation && !current.blankCreation) ||
        (event.target as Element).closest('[data-spatial-ui]')
      )
        return clearHover();
      const rect = container.getBoundingClientRect();
      const point = {x: event.clientX - rect.left, y: event.clientY - rect.top};
      if (current.blankCreation) {
        // Mirror tap priority without publishing a hover or moving a title.
        const hit = resolveTap(point);
        const target = hit.renderId ? 'existing' : hit.blocked ? 'blocked' : creationLineTarget(point, current.relationIds);
        if (target !== container.dataset.createTarget) {
          if (target) container.dataset.createTarget = target;
          else delete container.dataset.createTarget;
        }
        return;
      }
      const hit = resolveTap(point, true),
        edges = focusEdgesAt(point, current.relationIds);
      const target = threadAt(point, hit, edges);
      const node = hit.renderId && adapter.projection.nodes.find((node) => node.renderId === hit.renderId);
      const record = node && node.kind !== 'aggregate' ? node.renderId : null;
      const line = edges.focused[0];
      const selectable =
        record &&
        node &&
        (isHitFocusEligible(node.layerId, hitFocusLayerId()) || focusPeer(record) || current.readingContext?.targetRenderIds.has(record));
      if (target || line || selectable) container.dataset.selectable = 'true';
      else delete container.dataset.selectable;
      container.style.cursor = target || line || selectable ? 'pointer' : '';
      // Preserve role previews in focus mode. A direct relation also
      // supports tracing from the line back to its name in the overview.
      const canTrace =
        current.readingContext?.scope === 'focus' ||
        (current.onSelectRelation && !hit.blocked && !current.projectionPending && edges.foreground[0] === line);
      runtimeRef.current.setHoveredBranch(canTrace && !record && !target && line ? line.renderId : null);
      publishHover(target ?? record);
    };
    container.addEventListener('pointermove', hover);
    container.addEventListener('pointerleave', clearHover);
    container.addEventListener('pointerleave', leaveCanvas);
    container.addEventListener('wheel', releaseTitle);
    container.addEventListener('wheel', clearHover);
    gesturesRef.current = handle;
    return () => {
      container.removeEventListener('pointermove', hover);
      container.removeEventListener('pointerleave', clearHover);
      container.removeEventListener('pointerleave', leaveCanvas);
      container.removeEventListener('wheel', releaseTitle);
      container.removeEventListener('wheel', clearHover);
      probeRef.current = null;
      gesturesRef.current = null;
      handle.dispose();
      clearTarget();
      targetMarker.remove();
    };
  }, [publishHover, clearHover]);
  useEffect(() => {
    if (!props.nodeDrag) return;
    const cancel = (event: KeyboardEvent) => {
      if (event.key === 'Escape') gesturesRef.current?.cancelInteraction();
    };
    window.addEventListener('keydown', cancel);
    return () => window.removeEventListener('keydown', cancel);
  }, [!!props.nodeDrag]);
}
