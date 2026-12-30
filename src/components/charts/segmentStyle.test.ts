import { describe, it, expect } from 'vitest';
import { hatchId, segmentStyle, swatchStyle } from './segmentStyle';

const look = {
  colorIndex: 2,
  tint: 1,
  muted: false,
  uncategorized: false,
  noSub: false,
};

describe('segmentStyle', () => {
  it('fills a sub-category with a tint of its category colour', () => {
    expect(segmentStyle(look)).toEqual({
      fill: 'hsl(var(--chart-3))',
      fillOpacity: 0.85,
      stroke: 'hsl(var(--chart-3))',
    });
  });

  it('hatches the no-sub-category slice in its category colour', () => {
    expect(segmentStyle({ ...look, noSub: true }, 'chart1')).toEqual({
      fill: `url(#${hatchId('chart1', 2)})`,
      stroke: 'hsl(var(--chart-3))',
    });
  });

  it('mutes an archived no-sub-category slice like any archived one', () => {
    expect(
      segmentStyle({ ...look, noSub: true, muted: true }, 'chart1')
    ).toEqual({
      fill: 'hsl(var(--muted-foreground))',
      fillOpacity: 0.35,
      stroke: 'hsl(var(--muted-foreground))',
    });
  });

  it('outlines the uncategorized slice', () => {
    expect(segmentStyle({ ...look, tint: 0, uncategorized: true })).toEqual({
      fill: 'hsl(var(--muted))',
      fillOpacity: 1,
      stroke: 'hsl(var(--muted-foreground))',
    });
  });

  it.each([1, 4, 9])('outlines tint %i in its category colour', (tint) => {
    expect(segmentStyle({ ...look, tint }).stroke).toBe('hsl(var(--chart-3))');
  });

  it('leaves a category without an outline', () => {
    expect(segmentStyle({ ...look, tint: 0 })).not.toHaveProperty('stroke');
  });
});

describe('swatchStyle', () => {
  it('stripes the no-sub-category swatch in its category colour', () => {
    const s = swatchStyle({ ...look, noSub: true });
    expect(s.backgroundImage).toContain('repeating-linear-gradient');
    expect(s.backgroundImage).toContain('var(--chart-3)');
    expect(s.backgroundColor).toBeUndefined();
    expect(s.border).toBe('1px solid hsl(var(--chart-3))');
  });

  it('keeps a plain swatch for a sub-category', () => {
    expect(swatchStyle(look)).toEqual({
      backgroundColor: 'hsl(var(--chart-3) / 0.85)',
      border: '1px solid hsl(var(--chart-3))',
    });
  });

  // An `opacity` on the swatch would fade its border too.
  it('keeps the outline of an archived swatch at full strength', () => {
    expect(swatchStyle({ ...look, muted: true })).toEqual({
      backgroundColor: 'hsl(var(--muted-foreground) / 0.35)',
      border: '1px solid hsl(var(--muted-foreground))',
    });
  });
});
