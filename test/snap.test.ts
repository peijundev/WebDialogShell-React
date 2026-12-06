import { describe, expect, it } from 'vitest';
import {
  autosizedRect,
  clampRect,
  maximizedRect,
  nearestDockPosition,
  positionRect,
  snapRect,
  snapZoneFor,
  tile,
  workArea,
} from '../src/snap';

const viewport = { width: 1200, height: 800 };

describe('tile', () => {
  it('splits an area into a square-ish grid', () => {
    const rects = tile({ left: 0, top: 0, width: 1000, height: 800 }, 4);
    expect(rects).toEqual([
      { left: 0, top: 0, width: 500, height: 400 },
      { left: 500, top: 0, width: 500, height: 400 },
      { left: 0, top: 400, width: 500, height: 400 },
      { left: 500, top: 400, width: 500, height: 400 },
    ]);
  });

  it('applies padding and gap', () => {
    const rects = tile(
      { left: 10, top: 10, width: 1000, height: 800 },
      4,
      { columns: 2, gap: 20, padding: 10 },
    );
    expect(rects).toEqual([
      { left: 20, top: 20, width: 480, height: 380 },
      { left: 520, top: 20, width: 480, height: 380 },
      { left: 20, top: 420, width: 480, height: 380 },
      { left: 520, top: 420, width: 480, height: 380 },
    ]);
  });

  it('derives rows from the column count and returns only count cells', () => {
    const rects = tile({ left: 0, top: 0, width: 800, height: 900 }, 5, { columns: 2 });
    expect(rects).toHaveLength(5);
    expect(rects[4]).toMatchObject({ left: 0, top: 600, width: 400, height: 300 });
  });

  it('returns no cells for a non-positive count', () => {
    expect(tile({ left: 0, top: 0, width: 800, height: 600 }, 0)).toEqual([]);
    expect(tile({ left: 0, top: 0, width: 800, height: 600 }, -2)).toEqual([]);
  });
});

describe('workArea', () => {
  it('subtracts the dock edge', () => {
    expect(workArea(viewport, true, 'bottom')).toEqual({
      left: 0,
      top: 0,
      width: 1200,
      height: 744,
    });
    expect(workArea(viewport, true, 'left')).toEqual({
      left: 220,
      top: 0,
      width: 980,
      height: 800,
    });
    expect(workArea(viewport, false, 'left')).toEqual({
      left: 0,
      top: 0,
      width: 1200,
      height: 800,
    });
  });
});

describe('snapRect', () => {
  const area = { left: 220, top: 0, width: 980, height: 744 };

  it('splits left / right / bottom and fills top', () => {
    expect(snapRect(area, 'left')).toEqual({ left: 220, top: 0, width: 490, height: 744 });
    expect(snapRect(area, 'right')).toEqual({ left: 710, top: 0, width: 490, height: 744 });
    expect(snapRect(area, 'bottom')).toEqual({ left: 220, top: 372, width: 980, height: 372 });
    expect(snapRect(area, 'top')).toEqual(area);
  });

  it('maximizes with an 8px inset', () => {
    expect(maximizedRect(area)).toEqual({ left: 228, top: 8, width: 964, height: 728 });
  });
});

describe('snapZoneFor', () => {
  it('picks the nearest edge within the threshold', () => {
    expect(snapZoneFor({ x: 10, y: 400 }, viewport, 48, true)).toBe('left');
    expect(snapZoneFor({ x: 1190, y: 400 }, viewport, 48, true)).toBe('right');
    expect(snapZoneFor({ x: 600, y: 5 }, viewport, 48, true)).toBe('top');
    expect(snapZoneFor({ x: 600, y: 795 }, viewport, 48, true)).toBe('bottom');
  });

  it('returns null in the middle or when disabled', () => {
    expect(snapZoneFor({ x: 600, y: 400 }, viewport, 48, true)).toBeNull();
    expect(snapZoneFor({ x: 2, y: 400 }, viewport, 48, false)).toBeNull();
  });

  it('prefers corners when both axes are within the threshold', () => {
    expect(snapZoneFor({ x: 10, y: 10 }, viewport, 48, true)).toBe('top-left');
    expect(snapZoneFor({ x: 1190, y: 10 }, viewport, 48, true)).toBe('top-right');
    expect(snapZoneFor({ x: 10, y: 790 }, viewport, 48, true)).toBe('bottom-left');
    expect(snapZoneFor({ x: 1190, y: 790 }, viewport, 48, true)).toBe('bottom-right');
    expect(snapZoneFor({ x: 10, y: 10 }, viewport, 48, true, false)).toBe('left');
  });
});

describe('corner snapRect', () => {
  const area = { left: 220, top: 0, width: 980, height: 744 };

  it('splits into quarters', () => {
    expect(snapRect(area, 'top-left')).toEqual({ left: 220, top: 0, width: 490, height: 372 });
    expect(snapRect(area, 'top-right')).toEqual({ left: 710, top: 0, width: 490, height: 372 });
    expect(snapRect(area, 'bottom-left')).toEqual({ left: 220, top: 372, width: 490, height: 372 });
    expect(snapRect(area, 'bottom-right')).toEqual({ left: 710, top: 372, width: 490, height: 372 });
  });
});

describe('positionRect', () => {
  const size = { width: 400, height: 300 };

  it('centers and resolves px / percent edges', () => {
    expect(positionRect('center', size, viewport, 200, 150)).toEqual({
      left: 400,
      top: 250,
      width: 400,
      height: 300,
    });
    expect(positionRect({ left: 40, top: '25%' }, size, viewport, 200, 150)).toEqual({
      left: 40,
      top: 200,
      width: 400,
      height: 300,
    });
    expect(positionRect({ right: 60, bottom: 40 }, size, viewport, 200, 150)).toEqual({
      left: 740,
      top: 460,
      width: 400,
      height: 300,
    });
    expect(positionRect({ left: '10%', top: '50%' }, size, viewport, 200, 150)).toEqual({
      left: 120,
      top: 400,
      width: 400,
      height: 300,
    });
  });

  it('derives size when opposite edges are both provided', () => {
    expect(positionRect({ left: '10%', right: '10%' }, size, viewport, 200, 150)).toEqual({
      left: 120,
      top: 250,
      width: 960,
      height: 300,
    });
    expect(positionRect({ top: '10%', bottom: '10%' }, size, viewport, 200, 150)).toEqual({
      left: 400,
      top: 80,
      width: 400,
      height: 640,
    });
  });

  it('clamps to maxWidth / maxHeight', () => {
    expect(positionRect('center', { width: 900, height: 700 }, viewport, 200, 150, 500, 400)).toEqual({
      left: 350,
      top: 200,
      width: 500,
      height: 400,
    });
  });

  it('falls back to center for invalid values and returns null without a position', () => {
    expect(positionRect({ left: 'nope', top: 'nope' }, size, viewport, 200, 150)).toEqual({
      left: 400,
      top: 250,
      width: 400,
      height: 300,
    });
    expect(positionRect(undefined, size, viewport, 200, 150)).toBeNull();
  });
});

describe('max size clamping', () => {
  it('caps clampRect and maximizedRect', () => {
    expect(
      clampRect({ left: 10, top: 10, width: 900, height: 700 }, viewport, 200, 150, 500, 400),
    ).toEqual({ left: 10, top: 10, width: 500, height: 400 });
    expect(maximizedRect({ left: 0, top: 0, width: 1200, height: 800 }, 200, 150, 500, 400)).toEqual({
      left: 8,
      top: 8,
      width: 500,
      height: 400,
    });
  });
});

describe('autosizedRect', () => {
  const metrics = { contentWidth: 640, contentHeight: 420, chromeWidth: 2, chromeHeight: 40 };

  it('adds chrome and clamps to min / max / viewport', () => {
    expect(autosizedRect(metrics, viewport, 200, 150)).toEqual({ width: 642, height: 460 });
    expect(autosizedRect(metrics, viewport, 700, 500)).toEqual({ width: 700, height: 500 });
    expect(autosizedRect(metrics, viewport, 200, 150, 500, 300)).toEqual({ width: 500, height: 300 });
  });
});

describe('nearestDockPosition', () => {
  it('snaps to the closest edge', () => {
    expect(nearestDockPosition({ x: 8, y: 400 }, viewport)).toBe('left');
    expect(nearestDockPosition({ x: 1192, y: 400 }, viewport)).toBe('right');
    expect(nearestDockPosition({ x: 600, y: 796 }, viewport)).toBe('bottom');
  });
});
