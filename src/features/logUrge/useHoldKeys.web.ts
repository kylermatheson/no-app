import { useEffect, type RefObject } from 'react';

/** Space or Enter works as the hold on web (spec P0-2). */
export function useHoldKeys(ref: RefObject<unknown>, press: () => void, release: () => void): void {
  useEffect(() => {
    const el = ref.current as HTMLElement | null;
    if (!el) return;
    let down = false;
    const isKey = (e: KeyboardEvent) => e.key === ' ' || e.key === 'Enter';
    const onDown = (e: KeyboardEvent) => {
      if (!isKey(e)) return;
      e.preventDefault();
      if (e.repeat || down) return;
      down = true;
      press();
    };
    const onUp = (e: KeyboardEvent) => {
      if (!isKey(e)) return;
      e.preventDefault();
      if (!down) return;
      down = false;
      release();
    };
    const onBlur = () => {
      if (down) {
        down = false;
        release();
      }
    };
    el.addEventListener('keydown', onDown);
    el.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      el.removeEventListener('keydown', onDown);
      el.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [ref, press, release]);
}
