import type { DockPosition, Point, Rect, SnapZone, Viewport, WindowPosition } from './types.js';

export const DOCK_BOTTOM_SIZE = 56;
export const DOCK_SIDE_SIZE = 220;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function sizeCeiling(min: number, viewportLimit: number, max?: number): number {
  const configured = max !== undefined && Number.isFinite(max) ? max : Infinity;
  return Math.max(min, Math.min(configured, Math.max(min, viewportLimit)));
}

function parsePositionValue(value: number | string | undefined, base: number): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.endsWith('%')) {
    const percent = Number.parseFloat(trimmed.slice(0, -1));
    return Number.isFinite(percent) ? (base * percent) / 100 : null;
  }
  const parsed = Number.parseFloat(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Resolve `defaultPosition` into a rect. Percentages are relative to the
 * viewport. Returns null when no position is provided.
 */
export function positionRect(
  position: WindowPosition | undefined,
  size: { width: number; height: number },
  viewport: Viewport,
  minWidth: number,
  minHeight: number,
  maxWidth?: number,
  maxHeight?: number,
): Rect | null {
  if (!position) return null;
  const widthCeiling = sizeCeiling(minWidth, viewport.width - 16, maxWidth);
  const heightCeiling = sizeCeiling(minHeight, viewport.height - 16, maxHeight);
  let width = clamp(Number.isFinite(size.width) ? size.width : minWidth, minWidth, widthCeiling);
  let height = clamp(Number.isFinite(size.height) ? size.height : minHeight, minHeight, heightCeiling);

  if (position === 'center') {
    return {
      left: Math.round((viewport.width - width) / 2),
      top: Math.round((viewport.height - height) / 2),
      width,
      height,
    };
  }

  const leftValue = parsePositionValue(position.left, viewport.width);
  const rightValue = parsePositionValue(position.right, viewport.width);
  const topValue = parsePositionValue(position.top, viewport.height);
  const bottomValue = parsePositionValue(position.bottom, viewport.height);
  const left = leftValue === null ? null : Math.round(leftValue);
  const right = rightValue === null ? null : Math.round(rightValue);
  const top = topValue === null ? null : Math.round(topValue);
  const bottom = bottomValue === null ? null : Math.round(bottomValue);

  if (left !== null && right !== null) {
    width = clamp(viewport.width - left - right, minWidth, widthCeiling);
  }
  if (top !== null && bottom !== null) {
    height = clamp(viewport.height - top - bottom, minHeight, heightCeiling);
  }

  const x = left !== null ? left : right !== null ? viewport.width - right - width : (viewport.width - width) / 2;
  const y = top !== null ? top : bottom !== null ? viewport.height - bottom - height : (viewport.height - height) / 2;

  return clampRect(
    { left: Math.round(x), top: Math.round(y), width, height },
    viewport,
    minWidth,
    minHeight,
    maxWidth,
    maxHeight,
  );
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
export function maximizedRect(
  area: Rect,
  minWidth = 360,
  minHeight = 220,
  maxWidth?: number,
  maxHeight?: number,
): Rect {
  const widthCap = maxWidth !== undefined && Number.isFinite(maxWidth) ? Math.max(minWidth, maxWidth) : Infinity;
  const heightCap = maxHeight !== undefined && Number.isFinite(maxHeight) ? Math.max(minHeight, maxHeight) : Infinity;
  return {
    left: area.left + 8,
    top: area.top + 8,
    width: Math.max(minWidth, Math.min(area.width - 16, widthCap)),
    height: Math.max(minHeight, Math.min(area.height - 16, heightCap)),
  };
}

export function snapRect(area: Rect, zone: SnapZone, maxWidth?: number, maxHeight?: number): Rect {
  const widthCap = maxWidth !== undefined && Number.isFinite(maxWidth) ? Math.max(1, Math.min(maxWidth, area.width)) : area.width;
  const heightCap = maxHeight !== undefined && Number.isFinite(maxHeight) ? Math.max(1, Math.min(maxHeight, area.height)) : area.height;
  const halfWidth = Math.min(area.width / 2, widthCap);
  const halfHeight = Math.min(area.height / 2, heightCap);

  if (zone === 'top-left') {
    return { left: area.left, top: area.top, width: halfWidth, height: halfHeight };
  }
  if (zone === 'top-right') {
    return {
      left: area.left + area.width - halfWidth,
      top: area.top,
      width: halfWidth,
      height: halfHeight,
    };
  }
  if (zone === 'bottom-left') {
    return {
      left: area.left,
      top: area.top + area.height - halfHeight,
      width: halfWidth,
      height: halfHeight,
    };
  }
  if (zone === 'bottom-right') {
    return {
      left: area.left + area.width - halfWidth,
      top: area.top + area.height - halfHeight,
      width: halfWidth,
      height: halfHeight,
    };
  }
  if (zone === 'left') {
    return { left: area.left, top: area.top, width: halfWidth, height: heightCap };
  }
  if (zone === 'right') {
    return {
      left: area.left + area.width - halfWidth,
      top: area.top,
      width: halfWidth,
      height: heightCap,
    };
  }
  if (zone === 'bottom') {
    return {
      left: area.left,
      top: area.top + area.height - halfHeight,
      width: widthCap,
      height: halfHeight,
    };
  }
  return { left: area.left, top: area.top, width: widthCap, height: heightCap };
}

/** Nearest edge within `threshold`, or null. */
export function snapZoneFor(
  point: Point,
  viewport: Viewport,
  threshold: number,
  enabled: boolean,
  corners = true,
): SnapZone | null {
  if (!enabled) return null;
  const limit = clamp(threshold, 12, 160);
  const horizontal = point.x <= limit ? 'left' : viewport.width - point.x <= limit ? 'right' : null;
  const vertical = point.y <= limit ? 'top' : viewport.height - point.y <= limit ? 'bottom' : null;

  if (corners && horizontal && vertical) {
    return `${vertical}-${horizontal}` as SnapZone;
  }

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

/** Size a window from measured content plus chrome, clamped to min / max / viewport. */
export function autosizedRect(
  metrics: { contentWidth: number; contentHeight: number; chromeWidth: number; chromeHeight: number },
  viewport: Viewport,
  minWidth: number,
  minHeight: number,
  maxWidth?: number,
  maxHeight?: number,
): { width: number; height: number } {
  return {
    width: clamp(
      metrics.contentWidth + metrics.chromeWidth,
      minWidth,
      sizeCeiling(minWidth, viewport.width - 16, maxWidth),
    ),
    height: clamp(
      metrics.contentHeight + metrics.chromeHeight,
      minHeight,
      sizeCeiling(minHeight, viewport.height - 16, maxHeight),
    ),
  };
}

export function nearestDockPosition(point: Point, viewport: Viewport): DockPosition {
  const left = point.x;
  const right = viewport.width - point.x;
  const bottom = viewport.height - point.y;
  const nearest = Math.min(left, right, bottom);
  if (nearest === bottom) return 'bottom';
  return left < right ? 'left' : 'right';
}

export interface TileOptions {
  /** Preferred column count. Omit to derive a square-ish grid. */
  columns?: number;
  /** Preferred row count. Omit to derive it from the column count. */
  rows?: number;
  /** Gap between cells in px. */
  gap?: number;
  /** Padding inside the tiled area in px. */
  padding?: number;
}

/**
 * Split a work area into `count` grid cells. The returned rects are ordered
 * left-to-right, top-to-bottom and are already rounded to whole pixels.
 */
export function tile(area: Rect, count: number, options: TileOptions = {}): Rect[] {
  const total = Math.max(0, Math.floor(count));
  if (total === 0) return [];
  const gap = Number.isFinite(options.gap) ? Math.max(0, options.gap as number) : 0;
  const padding = Number.isFinite(options.padding) ? Math.max(0, options.padding as number) : 0;
  const innerWidth = Math.max(0, area.width - padding * 2);
  const innerHeight = Math.max(0, area.height - padding * 2);

  let columns = Number.isFinite(options.columns)
    ? Math.max(1, Math.floor(options.columns as number))
    : 0;
  let rows = Number.isFinite(options.rows) ? Math.max(1, Math.floor(options.rows as number)) : 0;
  if (columns === 0 && rows === 0) columns = Math.ceil(Math.sqrt(total));
  if (columns === 0) columns = Math.ceil(total / rows);
  if (rows === 0) rows = Math.ceil(total / columns);
  rows = Math.max(rows, Math.ceil(total / columns));

  const cellWidth = Math.max(0, (innerWidth - gap * (columns - 1)) / columns);
  const cellHeight = Math.max(0, (innerHeight - gap * (rows - 1)) / rows);
  const rects: Rect[] = [];
  for (let index = 0; index < total; index += 1) {
    const row = Math.floor(index / columns);
    const column = index % columns;
    rects.push({
      left: Math.round(area.left + padding + column * (cellWidth + gap)),
      top: Math.round(area.top + padding + row * (cellHeight + gap)),
      width: Math.round(cellWidth),
      height: Math.round(cellHeight),
    });
  }
  return rects;
}

export function clampRect(
  rect: Rect,
  viewport: Viewport,
  minWidth: number,
  minHeight: number,
  maxWidth?: number,
  maxHeight?: number,
): Rect {
  const width = clamp(rect.width, minWidth, sizeCeiling(minWidth, viewport.width - 16, maxWidth));
  const height = clamp(rect.height, minHeight, sizeCeiling(minHeight, viewport.height - 16, maxHeight));
  return {
    left: clamp(rect.left, -(width - 120), Math.max(0, viewport.width - 120)),
    top: clamp(rect.top, 0, Math.max(0, viewport.height - 40)),
    width,
    height,
  };
}
