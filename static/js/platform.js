/* The one place that asks the browser about media features and reads CSS tokens, so JavaScript
   follows the same breakpoint and the same beat as the stylesheets. */
export const COMPACT_MAX_WIDTH = 800;
export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

export function matchesMedia(windowObj, query) {
  return Boolean(windowObj?.matchMedia?.(query).matches);
}

export function prefersReducedMotion(windowObj) {
  return matchesMedia(windowObj, REDUCED_MOTION_QUERY);
}

export function hasFinePointer(windowObj) {
  return matchesMedia(windowObj, "(hover: hover) and (pointer: fine)");
}

export function readToken(document, name, fallback) {
  const raw = document.defaultView.getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return raw || fallback;
}

export function readDurationMs(document, name, fallback) {
  const raw = readToken(document, name, "");
  const value = parseFloat(raw);
  if (!Number.isFinite(value)) {
    return fallback;
  }
  return raw.endsWith("ms") ? value : value * 1000;
}
