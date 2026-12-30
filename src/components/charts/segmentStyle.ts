import type { CSSProperties } from 'react';

export interface SegmentLook {
  colorIndex: number;
  tint: number; // 0 for categories; 1..n for sub-categories
  muted: boolean;
  uncategorized: boolean;
  noSub: boolean; // the category's lines without a sub-category: hatched
}

const chartColor = (colorIndex: number): string =>
  `var(--chart-${colorIndex + 1})`;

/** Id of the sunburst's hatch `<pattern>` for one palette colour. */
export const hatchId = (prefix: string, colorIndex: number): string =>
  `${prefix}-hatch-${colorIndex}`;

interface Paint {
  color: string; // a CSS variable reference, without `hsl()`
  opacity: number;
  outline?: string;
}

// A pale fill does not reach 3:1 against the card by itself: the full-strength
// outline does (HAN-112).
function paint({ colorIndex, tint, muted, uncategorized }: SegmentLook): Paint {
  const grey = 'var(--muted-foreground)';
  if (muted) return { color: grey, opacity: 0.35, outline: grey };
  if (uncategorized) {
    return { color: 'var(--muted)', opacity: 1, outline: grey };
  }
  const color = chartColor(colorIndex);
  if (tint === 0) return { color, opacity: 1 };
  return {
    color,
    opacity: Math.max(0.45, 0.85 - (tint - 1) * 0.1),
    outline: color,
  };
}

const isHatched = ({ noSub, muted, uncategorized }: SegmentLook): boolean =>
  noSub && !muted && !uncategorized;

/**
 * Fill and outline for a sunburst arc; no `stroke` means no outline. A
 * no-sub-category arc needs `hatchPrefix`, the prefix its chart's hatch
 * patterns were drawn with.
 */
export function segmentStyle(
  look: SegmentLook,
  hatchPrefix?: string
): CSSProperties {
  const { color, opacity, outline } = paint(look);
  const stroke = outline === undefined ? {} : { stroke: `hsl(${outline})` };
  if (isHatched(look) && hatchPrefix !== undefined) {
    return {
      fill: `url(#${hatchId(hatchPrefix, look.colorIndex)})`,
      ...stroke,
    };
  }
  return { fill: `hsl(${color})`, fillOpacity: opacity, ...stroke };
}

/** The same look as a CSS background, for HTML swatches. */
export function swatchStyle(look: SegmentLook): CSSProperties {
  const { color, opacity, outline } = paint(look);
  const border =
    outline === undefined ? {} : { border: `1px solid hsl(${outline})` };
  if (isHatched(look)) {
    return {
      backgroundImage: `repeating-linear-gradient(45deg, hsl(${color}) 0 2px, hsl(${color} / 0.3) 2px 4px)`,
      ...border,
    };
  }
  return { backgroundColor: `hsl(${color} / ${String(opacity)})`, ...border };
}
