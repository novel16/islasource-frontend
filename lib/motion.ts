export const REVEAL_STAGGER_STEP_MS = 75;
export const MAX_REVEAL_STAGGER_INDEX = 5;
export const HEADER_SCROLL_THRESHOLD_PX = 20;

export function revealDelayMs(stagger = 0): number {
  if (!Number.isFinite(stagger) || stagger <= 0) {
    return 0;
  }

  const clamped = Math.min(Math.floor(stagger), MAX_REVEAL_STAGGER_INDEX);
  return clamped * REVEAL_STAGGER_STEP_MS;
}

export function shouldDeferReveal(
  rectTop: number,
  viewportHeight: number,
  reducedMotion: boolean,
): boolean {
  if (reducedMotion || !Number.isFinite(viewportHeight) || viewportHeight <= 0) {
    return false;
  }

  return rectTop >= viewportHeight * 0.94;
}

export function isHeaderScrolled(scrollY: number): boolean {
  return Number.isFinite(scrollY) && scrollY > HEADER_SCROLL_THRESHOLD_PX;
}
