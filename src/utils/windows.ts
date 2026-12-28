// Android can open the app's window a second time before it closes the first.
// For a moment there are two of everything, and the old one, on its way out,
// must not take away what the new one put in a shared place.
//
// This keeps track of all of them. `use` gets the newest one that's still
// there, or null. Every window calls the returned function once, to get its
// own way of saying "here's mine" and "mine is gone" (null).
export function keepNewest<T>(use: (value: T | null) => void) {
  const present: { value: T }[] = [];
  return () => {
    let mine: { value: T } | null = null;
    return (value: T | null) => {
      if (value === null) {
        if (mine) present.splice(present.indexOf(mine), 1);
        mine = null;
      } else if (mine) {
        mine.value = value;
      } else {
        mine = { value };
        present.push(mine);
      }
      use(present.at(-1)?.value ?? null);
    };
  };
}

// The same idea for something that should run only once, like the audio player:
// the first window starts it, and it stops when the last one is gone.
export function runOnce(start: () => () => void) {
  let windows = 0;
  let stop: (() => void) | null = null;
  return () => {
    windows += 1;
    stop ??= start();
    return () => {
      windows -= 1;
      if (windows > 0) return;
      stop?.();
      stop = null;
    };
  };
}
