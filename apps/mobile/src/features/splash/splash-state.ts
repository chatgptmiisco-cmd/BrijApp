let shown = false;

/** The brand splash plays once per app launch (module state resets with the JS runtime). */
export function hasSplashPlayed(): boolean {
  return shown;
}

export function markSplashShown(): void {
  shown = true;
}
