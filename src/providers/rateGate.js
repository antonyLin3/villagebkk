// Lets at most `atOnce` calls run together and at most `perWindow` start in any `windowMs`
// (a sliding window, so two bursts either side of a reset cannot add up to twice the limit).
export function rateGate({ atOnce, perWindow, windowMs }) {
  let running = 0;
  const started = []; // start times inside the last window, oldest first
  return {
    take(now = Date.now()) {
      while (started.length && now - started[0] >= windowMs) started.shift();
      if (running >= atOnce || started.length >= perWindow) return false;
      started.push(now);
      running++;
      return true;
    },
    done() { running = Math.max(0, running - 1); },
  };
}
