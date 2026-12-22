import type {Vec3} from '../../../../../packages/spatial-engine/src/index.js';
import {clamp, EPSILON, finite, worldPerPixel} from './camera-distance.js';

type ScreenBox = {x: number; y: number; width: number; height: number};
type Axis = {x: number; y: number; z: number};
type FocusPlane = {
  camera: {near: number; far: number; fov: number};
  goal: {tx: number; ty: number; tz: number; distance: number};
  basis: {right: Axis; up: Axis};
  eye: Axis;
  viewport: ScreenBox;
  canvasHeight: number;
};

/** Compute the least pan that reveals the subject. The rig owns interruption,
 * animation and the choice of when to publish the resulting camera pose. */
export function revealPan(
  {camera, goal, basis, eye, viewport, canvasHeight}: FocusPlane,
  x: number,
  y: number,
  scale: number,
  controls: readonly ScreenBox[],
  titleMargin?: {x: number; y: number},
  protectedPoints?: readonly Vec3[],
  context?: {markers: Iterable<Vec3>; subjectInset: number; peerInset: number},
) {
  const {width, height} = viewport;
  const along = (point: Vec3, axis: Axis) =>
    (point[0] - goal.tx) * axis.x + (point[1] - goal.ty) * axis.y + (point[2] - goal.tz) * axis.z;
  const sx = viewport.x + width / 2 + x,
    sy = viewport.y + height / 2 - y;
  const occluded = controls.some((box) => sx >= box.x && sx <= box.x + box.width && sy >= box.y && sy <= box.y + box.height);
  // Reading keeps any visible marker stationary. An explicit edit request
  // also keeps the selected title inside the aperture, including at its edge.
  const safeX = Math.max(0, width / 2 - (titleMargin?.x ?? 0)),
    safeY = Math.max(0, height / 2 - (titleMargin?.y ?? 0));
  if (!protectedPoints?.length && !occluded && Math.abs(x) <= safeX && Math.abs(y) <= safeY) return;
  const limitX = titleMargin && !occluded ? safeX : Math.max(0, width / 2 - 112);
  const limitY = titleMargin && !occluded ? safeY : Math.max(0, height / 2 - 90);
  let dx = (x - clamp(x, -limitX, limitX)) * scale,
    dy = (y - clamp(y, -limitY, limitY)) * scale;
  let minX = -Infinity,
    maxX = Infinity,
    minY = -Infinity,
    maxY = Infinity;
  if (protectedPoints?.length) {
    // Admit nearby context in priority order only while it can coexist
    // with the subject at the user's current scale.
    const subjectLeft = (x - limitX) * scale,
      subjectRight = (x + limitX) * scale;
    const subjectBottom = (y - limitY) * scale,
      subjectTop = (y + limitY) * scale;
    for (const point of protectedPoints) {
      const pointDepth = goal.distance - along(point, eye);
      if (pointDepth <= camera.near || pointDepth >= camera.far) continue;
      const unit = worldPerPixel(camera.fov, pointDepth, canvasHeight);
      const px = viewport.x + width / 2 + along(point, basis.right) / unit;
      const py = viewport.y + height / 2 - along(point, basis.up) / unit;
      const left = Math.max(minX, (px - (viewport.x + width - 4)) * unit);
      const right = Math.min(maxX, (px - (viewport.x + 4)) * unit);
      const bottom = Math.max(minY, (viewport.y + 4 - py) * unit);
      const top = Math.min(maxY, (viewport.y + height - 4 - py) * unit);
      if (Math.max(left, subjectLeft) <= Math.min(right, subjectRight)) {
        minX = left;
        maxX = right;
      }
      if (Math.max(bottom, subjectBottom) <= Math.min(top, subjectTop)) {
        minY = bottom;
        maxY = top;
      }
    }
    // Only constrain the pan when the new subject and the parent can
    // both fit. Otherwise keep the new subject visible at this scale.
    dx = clamp(0, Math.max(minX, subjectLeft), Math.min(maxX, subjectRight));
    dy = clamp(0, Math.max(minY, subjectBottom), Math.min(maxY, subjectTop));
  }
  if (
    context &&
    !occluded &&
    (Math.abs(dx) > 1e-9 || Math.abs(dy) > 1e-9) &&
    Math.min(width, height) > context.subjectInset * 2
  ) {
    // Titles can wrap towards the interior. If possible keep the selected
    // ring and the already visible markers, each at its own depth. When
    // space runs out on an axis, keep the subject/parent pan for that axis.
    const reachX = width / 2 - context.subjectInset,
      reachY = height / 2 - context.subjectInset;
    const roomX = width / 2 - context.peerInset,
      roomY = height / 2 - context.peerInset;
    minX = Math.max(minX, (x - reachX) * scale);
    maxX = Math.min(maxX, (x + reachX) * scale);
    minY = Math.max(minY, (y - reachY) * scale);
    maxY = Math.min(maxY, (y + reachY) * scale);
    for (const point of context.markers) {
      const pointDepth = goal.distance - along(point, eye);
      if (pointDepth <= camera.near || pointDepth >= camera.far) continue;
      const unit = worldPerPixel(camera.fov, pointDepth, canvasHeight);
      const px = along(point, basis.right),
        py = along(point, basis.up);
      // Test the actual aperture before reserving marker clearance.
      // A point in the rim is visible, yet its title may already be
      // clipped. Excluding it here prevents a small orthogonal correction.
      if (Math.abs(px) > (width / 2) * unit || Math.abs(py) > (height / 2) * unit) continue;
      minX = Math.max(minX, px - roomX * unit);
      maxX = Math.min(maxX, px + roomX * unit);
      minY = Math.max(minY, py - roomY * unit);
      maxY = Math.min(maxY, py + roomY * unit);
      if (minX > maxX && minY > maxY) break;
    }
    const nextX = minX <= maxX ? clamp(dx, minX, maxX) : dx,
      nextY = minY <= maxY ? clamp(dy, minY, maxY) : dy;
    const cx = sx - nextX / scale,
      cy = sy + nextY / scale,
      inset = context.subjectInset;
    if (
      !controls.some(
        (b) => cx >= b.x - inset && cx <= b.x + b.width + inset && cy >= b.y - inset && cy <= b.y + b.height + inset,
      )
    ) {
      dx = nextX;
      dy = nextY;
    }
  }
  if (Math.abs(dx) < 1e-9 && Math.abs(dy) < 1e-9) return;

  return {dx, dy};
}

type FocusFrustum = {
  goal: {pitch: number; yaw: number};
  camera: {fov: number; aspect: number; near: number};
  viewport: {width: number; height: number};
  visible: ScreenBox;
  limits: {min: number; max: number};
  fitDistance: number;
};

/** Preserve the screen anchor. Choose the nearest distance that fits the
 * neighbouring layer at the final reading angle within the rig's limits. */
export function framedDistance(
  {limits, fitDistance, goal, camera, viewport, visible}: FocusFrustum,
  primary: Vec3,
  frame: readonly Vec3[],
  requested: number,
  offset?: {x: number; y: number},
  margin?: number,
): number {
  const base = clamp(finite(requested, fitDistance), limits.min, limits.max);
  const cosPitch = Math.cos(goal.pitch);
  const eyeX = Math.sin(goal.yaw) * cosPitch,
    eyeY = Math.sin(goal.pitch),
    eyeZ = Math.cos(goal.yaw) * cosPitch;
  // right = normalize(worldUp × eye), up = eye × right, forward = -eye: the basis focusNode() offsets against.
  let rightX = eyeZ,
    rightZ = -eyeX;
  const rightLength = Math.hypot(rightX, rightZ);
  if (rightLength < EPSILON) {
    rightX = 1;
    rightZ = 0;
  } else {
    rightX /= rightLength;
    rightZ /= rightLength;
  }
  const upX = eyeY * rightZ,
    upY = eyeZ * rightX - eyeX * rightZ,
    upZ = -eyeY * rightX;
  const forwardX = -eyeX,
    forwardY = -eyeY,
    forwardZ = -eyeZ;
  const tanV = Math.tan((camera.fov * Math.PI) / 360);
  const width = Math.max(1, viewport.width),
    height = Math.max(1, viewport.height);
  const aspect = Math.max(0.05, finite(camera.aspect, width / height));
  const centreX = visible.x + visible.width / 2,
    centreY = visible.y + visible.height / 2;
  const offsetXPx = offset?.x ?? 0,
    offsetYPx = offset?.y ?? 0;
  // Same mapping as focusNode's offset: one CSS pixel spans 2·tan(fov/2)/canvasHeight world units per distance.
  const offsetScale = (2 * tanV) / height;
  const shiftX = offsetXPx * offsetScale,
    shiftY = offsetYPx * offsetScale;
  const cx = width / (2 * Math.max(EPSILON, tanV * aspect)),
    cy = height / (2 * Math.max(EPSILON, tanV));
  const autoInset = clamp(Math.min(visible.width, visible.height) * 0.05, 12, 36);
  const requestedInset = margin === undefined || !Number.isFinite(margin) ? autoInset : Math.max(0, margin);
  // The safety inset is the anchor's own free space, so it has to be measured per side. An anchored node
  // sitting near an edge only has a few pixels to spare on that side; insisting on the full inset there
  // pushed the whole scene to the fallback limit although a directly connected end could legitimately use
  // part of that edge. Sides with room keep the full inset, near-edge sides shrink smoothly (a quarter of
  // the real room), and an anchor that is already outside keeps the real canvas edge on that side.
  const anchorX = centreX + offsetXPx,
    anchorY = centreY + offsetYPx;
  const edgeInset = (room: number) => Math.max(0, Math.min(requestedInset, room * 0.25));
  const minX = anchorX < visible.x ? visible.x : visible.x + edgeInset(anchorX - visible.x);
  const maxX =
    anchorX > visible.x + visible.width
      ? visible.x + visible.width
      : visible.x + visible.width - edgeInset(visible.x + visible.width - anchorX);
  const minY = anchorY < visible.y ? visible.y : visible.y + edgeInset(anchorY - visible.y);
  const maxY =
    anchorY > visible.y + visible.height
      ? visible.y + visible.height
      : visible.y + visible.height - edgeInset(visible.y + visible.height - anchorY);
  const nearestDepth = Math.max(0.5, camera.near * 2);
  // The subject sits on the anchor by construction (or at the visible centre without one); it is only
  // checked against the box while that anchor is really inside the visible region, so an edge anchor
  // can never make the whole frame unsatisfiable.
  const anchorInside =
    anchorX >= visible.x - 1 &&
    anchorX <= visible.x + visible.width + 1 &&
    anchorY >= visible.y - 1 &&
    anchorY <= visible.y + visible.height + 1;
  const points: {a: number; b: number; w: number}[] = anchorInside ? [{a: 0, b: 0, w: 0}] : [];
  for (const point of frame) {
    const px = point[0] - primary[0],
      py = point[1] - primary[1],
      pz = point[2] - primary[2];
    const a = px * rightX + pz * rightZ,
      b = px * upX + py * upY + pz * upZ,
      w = px * forwardX + py * forwardY + pz * forwardZ;
    if (Math.abs(a) < 1e-9 && Math.abs(b) < 1e-9 && Math.abs(w) < 1e-9) continue; // the subject itself
    points.push({a, b, w});
  }
  const fitsWithin = (distance: number, left: number, right: number, bottom: number, top: number): boolean => {
    for (const point of points) {
      const depth = distance + point.w;
      if (depth < nearestDepth) return false;
      const x = centreX + (cx * (point.a + shiftX * distance)) / depth;
      const y = centreY - (cy * (point.b - shiftY * distance)) / depth;
      if (x < left || x > right || y < bottom || y > top) return false;
    }
    return true;
  };
  const fits = (distance: number): boolean => fitsWithin(distance, minX, maxX, minY, maxY);
  if (fits(base)) return base;
  // Search the whole allowed range. The previous 2x/base+8 legibility budget stopped just short of the
  // shallowest containing distance for real adjacent layers (e.g. ~28.9 needed against a 27.2 cap) and left a
  // directly connected point off screen. `frame` only ever holds the directly connected displays of the
  // immediate neighbour layers, and the rig-wide distance limits bound the fallback when the points genuinely
  // cannot be contained, so the whole scene can never be shrunk without bound.
  const farthest = limits.max;
  const search = (test: (distance: number) => boolean): number | undefined => {
    if (!test(farthest)) return undefined;
    let low = base,
      high = farthest;
    for (let step = 0; step < 32; step += 1) {
      const middle = (low + high) / 2;
      if (test(middle)) high = middle;
      else low = middle;
    }
    return high;
  };
  // Before giving up on the safety inset, allow the real canvas bounds: a neighbour converging on an edge
  // anchor may only clear the inset at an unreasonable distance, but it must still stay inside the viewport.
  return (
    search(fits) ??
    search((distance) =>
      fitsWithin(distance, visible.x, visible.x + visible.width, visible.y, visible.y + visible.height),
    ) ??
    farthest
  );
}
