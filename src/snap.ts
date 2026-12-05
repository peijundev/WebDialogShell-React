import type { DockPosition, Point, Rect, SnapZone, Viewport } from './types.js';

export const DOCK_BOTTOM_SIZE = 56;
export const DOCK_SIDE_SIZE = 220;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Free area left after the dock claims one edge. */
export function workArea(
  viewport: Viewport,
  dock: boolean,
  position: DockPosition,
): Rect {
  const left = dock && position === 'left' ? DOCK_SIDE_SIZE : 0;
  const right = dock && position === 'right' ? DOCK_SIDE_SIZE : 0;
  const bottom = dock && position === 'bottom' ? DOCK_BOTTOM_SIZE : 0;
  return {
    left,
    top: 0,
    width: Math.max(0, viewport.width - left - right),
    height: Math.max(0, viewport.height - bottom),
  };
}

/** Maximize with an 8px breathing room inside the work area. */
export function maximizedRect(area: Rect, minWidth = 360, minHeight = 220): Rect {
  return {
    left: area.left + 8,
    top: area.top + 8,
    width: Math.max(minWidth, area.width - 16),
    height: Math.max(minHeight, area.height - 16),
  };
}

export function snapRect(area: Rect, zone: SnapZone): Rect {
  if (zone === 'left') {
    return { left: area.left, top: area.top, width: area.width / 2, height: area.height };
  }
  if (zone === 'right') {
    return {
      left: area.left + area.width / 2,
      top: area.top,
      width: area.width / 2,
      height: area.height,
    };
  }
  if (zone === 'bottom') {
    return {
      left: area.left,
      top: area.top + area.height / 2,
      width: area.width,
      height: area.height / 2,
    };
  }
  return { ...area };
}

/** Nearest edge within `threshold`, or null. */
export function snapZoneFor(
  point: Point,
  viewport: Viewport,
  threshold: number,
  enabled: boolean,
): SnapZone | null {
  if (!enabled) return null;
  const limit = clamp(threshold, 12, 160);
  const candidates: Array<[SnapZone, number]> = [
    ['left', point.x],
    ['right', viewport.width - point.x],
    ['top', point.y],
    ['bottom', viewport.height - point.y],
  ];
  candidates.sort((a, b) => a[1] - b[1]);
  const [zone, distance] = candidates[0];
  return distance <= limit ? zone : null;
}

export function nearestDockPosition(point: Point, viewport: Viewport): DockPosition {
  const left = point.x;
  const right = viewport.width - point.x;
  const bottom = viewport.height - point.y;
  const nearest = Math.min(left, right, bottom);
  if (nearest === bottom) return 'bottom';
  return left < right ? 'left' : 'right';
}

export function clampRect(rect: Rect, viewport: Viewport, minWidth: number, minHeight: number): Rect {
  const width = clamp(rect.width, minWidth, Math.max(minWidth, viewport.width - 16));
  const height = clamp(rect.height, minHeight, Math.max(minHeight, viewport.height - 16));
  return {
    left: clamp(rect.left, -(width - 120), Math.max(0, viewport.width - 120)),
    top: clamp(rect.top, 0, Math.max(0, viewport.height - 40)),
    width,
    height,
  };
}
