/* Tracking · cálculos puros de recorridos GPS. Distancias en metros, tiempos en ms. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Geo = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const EARTH_M = 6371008.8, KM_M = 1000, MI_M = 1609.344;
  const EFFORTS = [
    { label: '1 km', distanceM: 1000 }, { label: '5 km', distanceM: 5000 },
    { label: '10 km', distanceM: 10000 }, { label: 'Media maratón', distanceM: 21100 },
    { label: 'Maratón', distanceM: 42200 },
  ];
  const radians = degrees => degrees * Math.PI / 180;
  const validPoint = point => point && Number.isFinite(point.lat) && Number.isFinite(point.lon)
    && point.lat >= -90 && point.lat <= 90 && point.lon >= -180 && point.lon <= 180;
  function cleanPoints(points) {
    return (Array.isArray(points) ? points : []).filter(validPoint).map(point => ({
      lat: point.lat, lon: point.lon,
      ...(Number.isFinite(point.ele) ? { ele: point.ele } : {}),
      ...(Number.isFinite(point.t) ? { t: point.t } : {}),
    }));
  }
  function distanceMeters(a, b) {
    if (!validPoint(a) || !validPoint(b)) return NaN;
    const lat1 = radians(a.lat), lat2 = radians(b.lat), dLat = lat2 - lat1, dLon = radians(b.lon - a.lon);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
    return 2 * EARTH_M * Math.asin(Math.sqrt(Math.min(1, h)));
  }
  function median(values) {
    const sorted = values.slice().sort((a, b) => a - b), mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  }
  function smoothedElevations(points, windowSize = 3) {
    const radius = Math.max(0, Math.floor((Math.max(1, windowSize) - 1) / 2));
    return points.map((point, i) => {
      if (!Number.isFinite(point.ele)) return null;
      const values = points.slice(Math.max(0, i - radius), i + radius + 1).filter(p => Number.isFinite(p.ele)).map(p => p.ele);
      return values.length ? median(values) : null;
    });
  }
  function elevationDeltaByPoint(elevations, thresholdM = 3) {
    const deltas = new Array(elevations.length).fill(0);
    let anchor = null;
    elevations.forEach((value, i) => {
      if (!Number.isFinite(value)) return;
      if (anchor == null) { anchor = value; return; }
      const delta = value - anchor;
      if (Math.abs(delta) < thresholdM) return;
      deltas[i] = delta; anchor = value;
    });
    return deltas;
  }
  function elevationChanges(points, { thresholdM = 3, windowSize = 3 } = {}) {
    const deltas = elevationDeltaByPoint(smoothedElevations(points, windowSize), thresholdM);
    return deltas.reduce((totals, delta) => {
      if (delta > 0) totals.gainM += delta;
      else totals.lossM -= delta;
      return totals;
    }, { gainM: 0, lossM: 0 });
  }
  function routeSegments(points, { minSpeedMps = 0.5, maxGapMs = 120000, elevationThresholdM = 3, elevationWindow = 3, unit = 'km' } = {}) {
    const clean = cleanPoints(points), elevations = smoothedElevations(clean, elevationWindow);
    const elevationDeltas = elevationDeltaByPoint(elevations, elevationThresholdM);
    return clean.slice(1).map((point, index) => {
      const previous = clean[index], distanceM = distanceMeters(previous, point);
      const timeMs = Number.isFinite(previous.t) && Number.isFinite(point.t) && point.t >= previous.t ? point.t - previous.t : 0;
      const speedMps = timeMs > 0 ? distanceM / (timeMs / 1000) : null;
      const moving = timeMs > 0 && timeMs <= maxGapMs && speedMps >= minSpeedMps;
      const elevationDeltaM = elevationDeltas[index + 1];
      return { from: index, to: index + 1, distanceM, timeMs, speedMps, moving,
        paceSecPerUnit: moving ? pace(timeMs, distanceM, unit) : null, paceUnit: unit === 'mi' ? 'min/mi' : 'min/km',
        movingDistanceM: moving ? distanceM : 0, movingTimeMs: moving ? timeMs : 0,
        gainM: Math.max(0, elevationDeltaM), lossM: Math.max(0, -elevationDeltaM) };
    });
  }
  function unitMeters(unit) { return unit === 'mi' ? MI_M : KM_M; }
  function pace(timeMs, distanceM, unit = 'km') {
    return distanceM > 0 && timeMs >= 0 ? timeMs / 1000 / (distanceM / unitMeters(unit)) : null;
  }
  function finishSplit(split, index, unit) {
    const distanceM = split.distanceM, timeMs = Math.round(split.timeMs);
    return { index, distanceM, timeMs, paceSecPerUnit: pace(timeMs, distanceM, unit),
      paceSecPerKm: pace(timeMs, distanceM, 'km'), gainM: split.gainM, lossM: split.lossM,
      complete: distanceM >= unitMeters(unit) - 0.01 };
  }
  function splitsFromSegments(segments, unit = 'km') {
    const step = unitMeters(unit), out = [];
    let current = { distanceM: 0, timeMs: 0, gainM: 0, lossM: 0 };
    for (const segment of segments) {
      if (!segment.moving || segment.distanceM <= 0) continue;
      let remain = segment.distanceM, timeLeft = segment.movingTimeMs, gainLeft = segment.gainM, lossLeft = segment.lossM;
      while (remain > 1e-6) {
        const part = Math.min(remain, step - current.distanceM), ratio = part / remain;
        current.distanceM += part; current.timeMs += timeLeft * ratio;
        current.gainM += gainLeft * ratio; current.lossM += lossLeft * ratio;
        remain -= part; timeLeft *= 1 - ratio; gainLeft *= 1 - ratio; lossLeft *= 1 - ratio;
        if (current.distanceM >= step - 0.01) {
          current.distanceM = step; out.push(finishSplit(current, out.length + 1, unit));
          current = { distanceM: 0, timeMs: 0, gainM: 0, lossM: 0 };
        }
      }
    }
    if (current.distanceM > 0.01) out.push(finishSplit(current, out.length + 1, unit));
    return out;
  }
  function cumulativeMoving(segments) {
    const nodes = [{ distanceM: 0, timeMs: 0 }];
    for (const segment of segments) if (segment.moving) {
      const last = nodes[nodes.length - 1];
      nodes.push({ distanceM: last.distanceM + segment.distanceM, timeMs: last.timeMs + segment.movingTimeMs });
    }
    return nodes;
  }
  function timeAtDistance(nodes, distanceM) {
    let low = 1, high = nodes.length - 1;
    while (low <= high) {
      const middle = Math.floor((low + high) / 2);
      if (nodes[middle].distanceM < distanceM) low = middle + 1;
      else high = middle - 1;
    }
    if (low >= nodes.length) return null;
    const before = nodes[low - 1], after = nodes[low], span = after.distanceM - before.distanceM;
    return span ? before.timeMs + (after.timeMs - before.timeMs) * ((distanceM - before.distanceM) / span) : before.timeMs;
  }
  function bestEffortsFromSegments(segments, efforts = EFFORTS) {
    const nodes = cumulativeMoving(segments), total = nodes[nodes.length - 1].distanceM;
    return efforts.map(effort => {
      if (total < effort.distanceM) return { ...effort, timeMs: null, paceSecPerKm: null };
      let best = Infinity;
      for (let i = 1; i < nodes.length; i++) {
        const end = nodes[i];
        if (end.distanceM < effort.distanceM) continue;
        const start = timeAtDistance(nodes, end.distanceM - effort.distanceM);
        if (start != null) best = Math.min(best, end.timeMs - start);
      }
      const timeMs = Number.isFinite(best) ? Math.round(best) : null;
      return { ...effort, timeMs, paceSecPerKm: timeMs == null ? null : pace(timeMs, effort.distanceM, 'km') };
    });
  }
  function altitudeProfile(points, elevations = smoothedElevations(points)) {
    let distanceM = 0;
    return points.flatMap((point, i) => {
      if (i) distanceM += distanceMeters(points[i - 1], point);
      return Number.isFinite(elevations[i]) ? [{ distanceM, ele: elevations[i] }] : [];
    });
  }
  function metForSpeed(speedMps) {
    const kmh = speedMps * 3.6;
    if (kmh < 4) return 3.5;
    if (kmh < 6) return 4.3;
    if (kmh < 8) return 8.3;
    if (kmh < 10) return 9.8;
    if (kmh < 12) return 11;
    return 12.8;
  }
  function calories(movingDistanceM, movingTimeMs, weightKg) {
    if (!(movingDistanceM > 0) || !(movingTimeMs > 0) || !(weightKg > 0)) return null;
    const speed = movingDistanceM / (movingTimeMs / 1000), met = metForSpeed(speed);
    return met * 3.5 * weightKg / 200 * (movingTimeMs / 60000);
  }
  function projected(point, origin) {
    let deltaLon = point.lon - origin.lon;
    if (deltaLon > 180) deltaLon -= 360;
    if (deltaLon < -180) deltaLon += 360;
    const cosLat = Math.cos(radians((point.lat + origin.lat) / 2));
    return { x: EARTH_M * radians(deltaLon) * cosLat, y: EARTH_M * radians(point.lat - origin.lat) };
  }
  function pointLineDistance(point, start, end) {
    const p = projected(point, start), b = projected(end, start), dx = b.x, dy = b.y;
    const lengthSq = dx * dx + dy * dy;
    if (!lengthSq) return Math.hypot(p.x, p.y);
    const t = Math.max(0, Math.min(1, (p.x * dx + p.y * dy) / lengthSq));
    return Math.hypot(p.x - t * dx, p.y - t * dy);
  }
  function simplify(points, toleranceM = 5) {
    const clean = cleanPoints(points);
    if (clean.length <= 2 || !(toleranceM > 0)) return clean;
    const keep = new Uint8Array(clean.length); keep[0] = 1; keep[clean.length - 1] = 1;
    const stack = [[0, clean.length - 1]];
    while (stack.length) {
      const [start, end] = stack.pop(); let farthest = 0, index = -1;
      for (let i = start + 1; i < end; i++) {
        const distance = pointLineDistance(clean[i], clean[start], clean[end]);
        if (distance > farthest) { farthest = distance; index = i; }
      }
      if (farthest > toleranceM) { keep[index] = 1; stack.push([start, index], [index, end]); }
    }
    return clean.filter((point, i) => keep[i]);
  }
  function bounds(points) {
    const clean = cleanPoints(points);
    if (!clean.length) return null;
    return clean.reduce((box, point) => ({ minLat: Math.min(box.minLat, point.lat), minLon: Math.min(box.minLon, point.lon),
      maxLat: Math.max(box.maxLat, point.lat), maxLon: Math.max(box.maxLon, point.lon) }),
    { minLat: clean[0].lat, minLon: clean[0].lon, maxLat: clean[0].lat, maxLon: clean[0].lon });
  }
  function analyze(points, { unit = 'km', weightKg = null, splitUnit = 'km', ...options } = {}) {
    const clean = cleanPoints(points), legs = routeSegments(clean, { ...options, unit });
    const distanceM = legs.reduce((sum, leg) => sum + leg.distanceM, 0);
    const movingDistanceM = legs.reduce((sum, leg) => sum + leg.movingDistanceM, 0);
    const movingTimeMs = legs.reduce((sum, leg) => sum + leg.movingTimeMs, 0);
    const elevationGainM = legs.reduce((sum, leg) => sum + leg.gainM, 0);
    const elevationLossM = legs.reduce((sum, leg) => sum + leg.lossM, 0);
    const first = clean[0], last = clean[clean.length - 1];
    const totalTimeMs = first && last && Number.isFinite(first.t) && Number.isFinite(last.t) ? Math.max(0, last.t - first.t) : 0;
    const avgSpeedMps = movingTimeMs ? movingDistanceM / (movingTimeMs / 1000) : null;
    const elevations = smoothedElevations(clean, options.elevationWindow || 3);
    return {
      points: clean, distanceM, distanceKm: distanceM / KM_M, movingDistanceM,
      totalTimeMs, movingTimeMs, elevationGainM, elevationLossM,
      avgSpeedMps, avgSpeedKmh: avgSpeedMps == null ? null : avgSpeedMps * 3.6,
      averagePaceSecPerUnit: pace(movingTimeMs, movingDistanceM, unit), paceUnit: unit === 'mi' ? 'min/mi' : 'min/km',
      segments: legs, splits: splitsFromSegments(legs, splitUnit), bestEfforts: bestEffortsFromSegments(legs),
      altitudeProfile: altitudeProfile(clean, elevations), caloriesKcal: calories(movingDistanceM, movingTimeMs, weightKg),
      simplified: simplify(clean, options.simplifyToleranceM ?? 5), bounds: bounds(clean),
    };
  }

  return { EARTH_M, EFFORTS, cleanPoints, distanceMeters, smoothedElevations, elevationChanges,
    routeSegments, pace, splitsFromSegments, bestEffortsFromSegments, altitudeProfile, calories, simplify, bounds, analyze };
});

