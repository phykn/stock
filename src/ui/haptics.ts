/** A tiny tick under the thumb, on phones that allow it. */
export function tick(): void {
  navigator.vibrate?.(4);
}
