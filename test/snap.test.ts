import { describe, expect, it } from 'vitest';
import {
  maximizedRect,
  nearestDockPosition,
  snapRect,
  snapZoneFor,
  workArea,
} from '../src/snap';

const viewport = { width: 1200, height: 800 };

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
});

describe('nearestDockPosition', () => {
  it('snaps to the closest edge', () => {
    expect(nearestDockPosition({ x: 8, y: 400 }, viewport)).toBe('left');
    expect(nearestDockPosition({ x: 1192, y: 400 }, viewport)).toBe('right');
    expect(nearestDockPosition({ x: 600, y: 796 }, viewport)).toBe('bottom');
  });
});
