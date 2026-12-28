// Starter: single desktop layout. TODO: mobile/tablet breakpoints,
// bottom navigation on phones, reduced-motion support.
export function breakpointForWidth(width) {
  return 'desktop';
}
export function columnsForWidth(width) {
  return 3;
}
export function layoutForWidth(width, options = {}) {
  return { breakpoint: 'desktop', columns: 3, nav: 'side', density: 'compact', minTouchTarget: 32, motion: 'full' };
}
export function isTouchTargetOk(px) {
  return px >= 32; // TODO: accessibility minimum is 44.
}
