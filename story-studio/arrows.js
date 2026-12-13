/* Approved Success Story connectors. Compute visual spacing after resolving
   attachments, so the saved anchors, hit areas and module geometry stay intact. */
(function (APP) {
'use strict';

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const lerp = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const endStyle = end => {
  if (end === 'oval') return 'oval';
  return end && end !== 'none' ? 'open' : 'none';
};

function split(points, t) {
  const [a, b, c, d] = points;
  const ab = lerp(a, b, t), bc = lerp(b, c, t), cd = lerp(c, d, t);
  const left = lerp(ab, bc, t), right = lerp(bc, cd, t);
  const center = lerp(left, right, t);
  return [[a, ab, left, center], [center, right, cd, d]];
}

function separate(points) {
  return points.filter((p, i) => !i || distance(points[i - 1], p) > .001);
}

function curveSamples(points) {
  return Array.from({length: 33}, (_, i) => split(points, i / 32)[0][3]);
}

function pathParams(samples) {
  const lengths = [0];
  for (let i = 1; i < samples.length; i++) {
    lengths.push(lengths[i - 1] + distance(samples[i - 1], samples[i]));
  }
  const total = lengths.at(-1);
  return {total, atLength(at) {
    if (at <= 0) return 0;
    const upper = lengths.findIndex(n => n >= at);
    if (upper < 1 || at >= total) return 1;
    return (upper - 1 + (at - lengths[upper - 1]) / (lengths[upper] - lengths[upper - 1])) /
      (lengths.length - 1);
  }};
}

function layout(route, width, gaps) {
  const {geometry, kind, head, tail, samples, params} = route;
  let points = geometry.pts;
  const curve = kind === 'curve';
  const [first, last] = gaps;
  if (curve) {
    const end = params.atLength(params.total - last);
    points = split(split(points, end)[0], params.atLength(first) / end)[1];
  } else {
    points = samples.slice();
    const startLength = distance(points[0], points[1]);
    const endLength = distance(points.at(-1), points.at(-2));
    const start = lerp(points[0], points[1], Math.min(first / startLength, .42));
    const end = lerp(points.at(-1), points.at(-2), Math.min(last / endLength, .42));
    points[0] = start;
    points[points.length - 1] = end;
  }
  const tipScale = Math.min(1, params.total / 23);
  const tipLength = 6.08 * tipScale;
  const tipWidth = 2.72 * tipScale;
  const path = curve
    ? 'M' + points[0].join(' ') + 'C' + points.slice(1).map(p => p.join(' ')).join(' ')
    : 'M' + points.map(p => p.join(' ')).join('L');
  return {kind, points, path, head: endStyle(head), tail: endStyle(tail),
    width: Math.min(1.4, width * .84, Math.max(.55, params.total * .062)), tipLength, tipWidth};
}

function containsPoint(point, from, to) {
  const dx = to[0] - from[0], dy = to[1] - from[1];
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared <= .001) return false;
  const t = ((point[0] - from[0]) * dx + (point[1] - from[1]) * dy) / lengthSquared;
  return t > 0 && t < 1 && distance(point, lerp(from, to, t)) < 1;
}

function visible(object) {
  return !object.hidden && (object.op == null || object.op > 0);
}

// Allwinner's previously rebuilt diagram has triangles drawn as separate
// shapes. Associate a visible triangle only with its original line and tip.
function pairLegacyHeads(objects, paths) {
  const combined = new Map();
  const consumed = new Set();
  for (const object of objects) {
    const named = object.name?.match(/^(.*) · arrowhead ([<>])$/);
    const vertex = object.d?.match(/^M(-?[\d.]+) (-?[\d.]+)\s+L/);
    if (object.shape !== 'custom' || !visible(object) || object.rot || !named || !vertex ||
        !object.vb?.[2] || !object.vb?.[3]) continue;
    const [left, top, w, h] = object.vb;
    const point = [object.x + (Number(vertex[1]) - left) * object.w / w,
      object.y + (Number(vertex[2]) - top) * object.h / h];
    const end = named[2] === '<' ? 'head' : 'tail';
    for (const [line, route] of paths) {
      if (!visible(line) || line.grp !== object.grp || route[end] ||
          line.op !== object.op || !line.name?.startsWith(named[1] + ' · segment ')) continue;
      const terminal = end === 'head' ? route.geometry.A : route.geometry.B;
      if (distance(terminal.p, point) >= 1) continue;
      route[end] = 'open';
      consumed.add(object);
      const previous = combined.get(line) || {};
      previous[end] = object;
      combined.set(line, previous);
      break;
    }
  }
  return {combined, consumed};
}

function connected(endpoint, original, paths) {
  if (endpoint.glued) return false;
  for (const [line, route] of paths) {
    if (line === original || !visible(line)) continue;
    const pts = route.samples;
    if (distance(endpoint.p, pts[0]) < 1 && !route.head) return true;
    if (distance(endpoint.p, pts.at(-1)) < 1 && !route.tail) return true;
    if (pts.slice(1).some((p, i) => containsPoint(endpoint.p, pts[i], p))) return true;
  }
  return false;
}

// Several independent signals can run from the same port in the same
// direction. Register the common inset so their coincident tips stay aligned.
function sharedPort(object, route, side) {
  const atStart = side === 0;
  const end = atStart ? 'a' : 'b';
  const endpoint = atStart ? route.geometry.A : route.geometry.B;
  const tip = atStart ? route.head : route.tail;
  if (!endpoint.glued || endStyle(tip) !== 'open') return null;
  const near = atStart ? route.samples[1] : route.samples.at(-2);
  const span = distance(endpoint.p, near);
  if (span < .001) return null;
  const direction = near.map((value, axis) => Math.round(12 * (value - endpoint.p[axis]) / span));
  return JSON.stringify([object[end].id, object[end].site || 'c', ...direction]);
}

APP.storyArrow = {
  prepare(slide, lineGeom) {
    const objects = slide.data.objs;
    const paths = new Map();
    for (const object of objects) {
      if (object.type !== 'line') continue;
      const geometry = lineGeom(objects, object);
      const kind = object.kind || 'straight';
      const marker = value => value && value !== 'none' ? value : null;
      const samples = kind === 'curve' ? curveSamples(geometry.pts) : separate(geometry.pts);
      paths.set(object, { geometry, kind, head: marker(object.head), tail: marker(object.tail),
        samples, params: pathParams(samples) });
    }
    const {combined, consumed} = pairLegacyHeads(objects, paths);
    const candidates = [];
    const commonGaps = new Map();
    for (const [object, route] of paths) {
      if (endStyle(route.head) !== 'open' && endStyle(route.tail) !== 'open') continue;
      if (route.samples.length < 2 || !Number.isFinite(route.params.total) || route.params.total <= .001) {
        // Fall back to the source if a line has collapsed to a point.
        for (const original of Object.values(combined.get(object) || {})) consumed.delete(original);
        continue;
      }
      const ends = [route.geometry.A, route.geometry.B];
      const gaps = ends.map(p => connected(p, object, paths) ? 0 : Math.min(9.6, route.params.total * .16));
      const keys = ends.map((_, side) => sharedPort(object, route, side));
      keys.forEach((key, side) => {
        if (key) commonGaps.set(key, Math.min(commonGaps.get(key) ?? Infinity, gaps[side]));
      });
      candidates.push({object, route, gaps, keys});
    }
    const arrows = new Map();
    for (const {object, route, gaps, keys} of candidates) {
      arrows.set(object, layout(route, object.lw || 2, keys.map((key, side) =>
        key ? commonGaps.get(key) : gaps[side])));
    }
    return { arrows, consumed };
  },
  markers(arrow, color) {
    const {points, width, tipLength, tipWidth} = arrow;
    function marker(tip, neighbor, kind) {
      if (kind === 'none') return '';
      if (kind === 'oval') {
        return `<circle cx="${tip[0]}" cy="${tip[1]}" r="${tipWidth}" fill="${color}"/>`;
      }
      const span = distance(tip, neighbor);
      if (span <= .001) return '';
      const dx = (tip[0] - neighbor[0]) / span, dy = (tip[1] - neighbor[1]) / span;
      const x = tip[0] - dx * tipLength, y = tip[1] - dy * tipLength;
      const a = [x - dy * tipWidth, y + dx * tipWidth], b = [x + dy * tipWidth, y - dx * tipWidth];
      return `<path d="M${a.join(' ')}L${tip.join(' ')}L${b.join(' ')}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    const first = points.find(p => distance(p, points[0]) > .001);
    const last = points.slice(0, -1).reverse().find(p => distance(p, points.at(-1)) > .001);
    return (first ? marker(points[0], first, arrow.head) : '') +
      (last ? marker(points.at(-1), last, arrow.tail) : '');
  }
};
})(window.APP);
