/** "The first view of Saigon is decoded and ready": the opening waits for it before the clock face opens onto the city. */
let ready = false;
const subs = new Set<() => void>();

export const firstScene = {
  mark() {
    if (ready) return;
    ready = true;
    subs.forEach((f) => f());
    subs.clear();
  },
  on(f: () => void) {
    if (ready) f();
    else subs.add(f);
    return () => void subs.delete(f);
  },
};
