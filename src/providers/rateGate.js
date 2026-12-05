// Lets at most `atOnce` calls run together and at most `perWindow` start in any `windowMs`
// (a sliding window, so two bursts either side of a reset cannot add up to twice the limit).
// After `failed()`, nothing starts for `cooldownMs`, so an outage is not hit again on every request.
export function rateGate({ atOnce, perWindow, windowMs, cooldownMs = 0 }) {
  let running = 0, downUntil = 0;
  const started = []; // start times inside the last window, oldest first
  return {
    take(now = Date.now()) {
      while (started.length && now - started[0] >= windowMs) started.shift();
      if (now < downUntil) return false;
      if (running >= atOnce || started.length >= perWindow) return false;
      started.push(now);
      running++;
      return true;
    },
    done() { running = Math.max(0, running - 1); },
    failed(now = Date.now()) { downUntil = now + cooldownMs; },
  };
}
