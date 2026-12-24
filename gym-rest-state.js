/* Estado puro del descanso para que pausa y reinicio funcionen también sin conexión. */
'use strict';

(() => {
  function start(active, seconds, now, stopwatch) {
    active.restStopwatch = Boolean(stopwatch);
    active.restPaused = false;
    active.restRemaining = 0;
    active.restElapsed = 0;
    active.restTotal = seconds;
    active.restEnd = stopwatch ? 0 : now + seconds * 1000;
    active.restStart = stopwatch ? now : 0;
    return active;
  }

  function pause(active, now, stopwatch) {
    stopwatch = active.restStopwatch ?? stopwatch;
    if (active.restPaused) return active;
    if (stopwatch && active.restStart) {
      active.restElapsed = (active.restElapsed || 0) + Math.max(0, now - active.restStart) / 1000;
      active.restStart = 0;
    } else if (!stopwatch && active.restEnd) {
      active.restRemaining = Math.max(0, active.restEnd - now) / 1000;
      active.restEnd = 0;
    } else return active;
    active.restPaused = true;
    return active;
  }

  function resume(active, now, stopwatch) {
    stopwatch = active.restStopwatch ?? stopwatch;
    if (!active.restPaused) return active;
    if (stopwatch) active.restStart = now;
    else active.restEnd = now + (active.restRemaining || 0) * 1000;
    active.restPaused = false;
    return active;
  }

  function toggle(active, now, stopwatch) {
    return active.restPaused ? resume(active, now, stopwatch) : pause(active, now, stopwatch);
  }

  function reset(active, now, stopwatch) {
    stopwatch = active.restStopwatch ?? stopwatch;
    active.restPaused = false;
    active.restRemaining = 0;
    active.restElapsed = 0;
    active.restEnd = stopwatch ? 0 : now + Math.max(1, active.restTotal || 0) * 1000;
    active.restStart = stopwatch ? now : 0;
    return active;
  }

  function adjust(active, deltaSeconds, now) {
    if (active.restPaused) active.restRemaining = Math.max(1, (active.restRemaining || 0) + deltaSeconds);
    else if (active.restEnd) active.restEnd = Math.max(now + 1000, active.restEnd + deltaSeconds * 1000);
    active.restTotal = Math.max(1, (active.restTotal || 1) + deltaSeconds);
    return active;
  }

  function stop(active) {
    active.restEnd = 0;
    active.restStart = 0;
    active.restRemaining = 0;
    active.restElapsed = 0;
    active.restPaused = false;
    delete active.restStopwatch;
    return active;
  }

  function read(active, now, stopwatch) {
    stopwatch = active.restStopwatch ?? stopwatch;
    if (active.restPaused) {
      const seconds = stopwatch ? active.restElapsed || 0 : active.restRemaining || 0;
      const fraction = stopwatch ? 1 : Math.min(1, seconds / (active.restTotal || 1));
      return { seconds, fraction };
    }
    if (stopwatch) return { seconds: (active.restElapsed || 0) + Math.max(0, now - (active.restStart || now)) / 1000, fraction: 1 };
    const seconds = Math.max(0, (active.restEnd - now) / 1000);
    return { seconds, fraction: Math.min(1, seconds / (active.restTotal || 1)) };
  }

  /* v3.16.0 · Milisegundos hasta que cambie algo en la pantalla: el reloj del entreno o el del descanso (antes se miraba 4
     veces por segundo, también sin entrenar). Con la app escondida solo importa el final de la cuenta atrás, para avisar.
     null = no hay nada que esperar. */
  function nextTick(active, now, hidden) {
    const part = ms => ((ms % 1000) + 1000) % 1000, left = !active.restPaused && active.restEnd ? active.restEnd - now : null, LATE = 10;
    if (hidden) return left == null ? null : Math.max(0, left) + LATE;
    const waits = [1000 - part(now - active.start)];
    if (left != null) waits.push(left > 0 ? part(left) || 1000 : 0);
    else if (!active.restPaused && active.restStart) waits.push(1000 - part((active.restElapsed || 0) * 1000 + now - active.restStart));
    return Math.min(...waits) + LATE;
  }

  window.GymRest = Object.freeze({ start, pause, resume, toggle, reset, adjust, stop, read, nextTick, isStopwatch: (active, fallback) => active.restStopwatch ?? fallback });
})();
