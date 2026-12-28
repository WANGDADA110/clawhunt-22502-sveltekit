// One breakpoint policy for every surface: narrow phone, tablet, desktop.
// The Svelte page, the zero-dependency preview and tests all read this module.
export function breakpointForWidth(width) {
  if (!Number.isFinite(width) || width < 0) throw new Error('width must be a non-negative number');
  if (width < 640) return 'mobile';
  if (width < 1024) return 'tablet';
  return 'desktop';
}

export function columnsForWidth(width) {
  const bp = breakpointForWidth(width);
  return bp === 'mobile' ? 1 : bp === 'tablet' ? 2 : 3;
}

export function layoutForWidth(width, { reducedMotion = false } = {}) {
  const breakpoint = breakpointForWidth(width);
  return {
    breakpoint,
    columns: columnsForWidth(width),
    nav: breakpoint === 'mobile' ? 'bottom' : 'side',
    density: breakpoint === 'mobile' ? 'comfortable' : 'compact',
    minTouchTarget: 44,
    motion: reducedMotion ? 'reduced' : 'full',
  };
}

export function isTouchTargetOk(px) {
  return Number.isFinite(px) && px >= 44;
}
