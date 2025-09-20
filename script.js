// Utility: pseudo-random normal via Box-Muller
function randn(mean = 0, std = 1) {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  const z = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  return mean + std * z;
}

// Generate noisy quadratic: y = a x^2 + b x + c + noise
function generateNoisyQuadratic({ n = 150, noiseStd = 1.0, a = 0.5, b = 0, c = 0 } = {}) {
  const xs = Array.from({ length: n }, (_, i) => -5 + (10 * i) / (n - 1));
  const points = xs.map(x => {
    const yTrue = a * x * x + b * x + c;
    const y = yTrue + randn(0, noiseStd);
    return { x, y, yTrue };
  });
  return points;
}

// Simple linear scales
function scaleLinear(domain, range) {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  const m = (r1 - r0) / (d1 - d0);
  return (x) => r0 + (x - d0) * m;
}

function niceTicks(min, max, count = 10) {
  const span = max - min;
  if (span <= 0) return [min];
  const step = Math.pow(10, Math.floor(Math.log10(span / count)));
  const err = (count * step) / span;
  const factor = err <= 0.15 ? 10 : err <= 0.35 ? 5 : err <= 0.75 ? 2 : 1;
  const niceStep = step * factor;
  const niceMin = Math.floor(min / niceStep) * niceStep;
  const niceMax = Math.ceil(max / niceStep) * niceStep;
  const ticks = [];
  for (let v = niceMin; v <= niceMax + 1e-9; v += niceStep) ticks.push(+v.toFixed(10));
  return ticks;
}

function formatTick(v) {
  if (Math.abs(v) < 1e-9) return '0';
  const abs = Math.abs(v);
  const s = abs >= 1e4 ? v.toExponential(0) : v.toFixed(2);
  return s.replace(/\.00$/, '');
}

// Plot using SVG into a specific target SVG id (left column)
function plotInto(svgId, points, { a = 0.5, b = 0, c = 0 } = {}, predictions = null) {
  const svg = document.getElementById(svgId);
  const width = 800;
  const height = 320;
  const margin = { top: 20, right: 20, bottom: 40, left: 50 };
  const innerW = width - margin.left - margin.right;
  const innerH = height - margin.top - margin.bottom;

  svg.innerHTML = '';

  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.setAttribute('transform', `translate(${margin.left},${margin.top})`);
  svg.appendChild(g);

  const xVals = points.map(p => p.x);
  const yVals = points.map(p => p.y);
  const xMin = Math.min(...xVals);
  const xMax = Math.max(...xVals);
  const yMin = Math.min(...yVals);
  const yMax = Math.max(...yVals);

  const xScale = scaleLinear([xMin, xMax], [0, innerW]);
  const yScale = scaleLinear([yMin, yMax], [innerH, 0]);

  // Grid and axes
  const xTicks = niceTicks(xMin, xMax, 8);
  const yTicks = niceTicks(yMin, yMax, 6);

  const gridG = document.createElementNS(svg.namespaceURI, 'g');
  gridG.setAttribute('class', 'grid');
  g.appendChild(gridG);
  for (const xt of xTicks) {
    const x = xScale(xt);
    const line = document.createElementNS(svg.namespaceURI, 'line');
    line.setAttribute('x1', x);
    line.setAttribute('y1', 0);
    line.setAttribute('x2', x);
    line.setAttribute('y2', innerH);
    gridG.appendChild(line);
  }
  for (const yt of yTicks) {
    const y = yScale(yt);
    const line = document.createElementNS(svg.namespaceURI, 'line');
    line.setAttribute('x1', 0);
    line.setAttribute('y1', y);
    line.setAttribute('x2', innerW);
    line.setAttribute('y2', y);
    gridG.appendChild(line);
  }

  const axisG = document.createElementNS(svg.namespaceURI, 'g');
  axisG.setAttribute('class', 'axis');
  g.appendChild(axisG);

  // X axis line
  const xAxis = document.createElementNS(svg.namespaceURI, 'line');
  xAxis.setAttribute('x1', 0);
  xAxis.setAttribute('y1', innerH);
  xAxis.setAttribute('x2', innerW);
  xAxis.setAttribute('y2', innerH);
  axisG.appendChild(xAxis);
  // X ticks
  for (const xt of xTicks) {
    const x = xScale(xt);
    const tick = document.createElementNS(svg.namespaceURI, 'line');
    tick.setAttribute('x1', x);
    tick.setAttribute('y1', innerH);
    tick.setAttribute('x2', x);
    tick.setAttribute('y2', innerH + 6);
    axisG.appendChild(tick);

    const label = document.createElementNS(svg.namespaceURI, 'text');
    label.setAttribute('class', 'tick');
    label.setAttribute('x', x);
    label.setAttribute('y', innerH + 20);
    label.setAttribute('text-anchor', 'middle');
    label.textContent = formatTick(xt);
    axisG.appendChild(label);
  }

  // Y axis line
  const yAxis = document.createElementNS(svg.namespaceURI, 'line');
  yAxis.setAttribute('x1', 0);
  yAxis.setAttribute('y1', 0);
  yAxis.setAttribute('x2', 0);
  yAxis.setAttribute('y2', innerH);
  axisG.appendChild(yAxis);
  // Y ticks
  for (const yt of yTicks) {
    const y = yScale(yt);
    const tick = document.createElementNS(svg.namespaceURI, 'line');
    tick.setAttribute('x1', -6);
    tick.setAttribute('y1', y);
    tick.setAttribute('x2', 0);
    tick.setAttribute('y2', y);
    axisG.appendChild(tick);

    const label = document.createElementNS(svg.namespaceURI, 'text');
    label.setAttribute('class', 'tick');
    label.setAttribute('x', -10);
    label.setAttribute('y', y + 4);
    label.setAttribute('text-anchor', 'end');
    label.textContent = formatTick(yt);
    axisG.appendChild(label);
  }

  // True quadratic curve (smooth path)
  const curve = document.createElementNS(svg.namespaceURI, 'path');
  curve.setAttribute('class', 'curve');
  const samples = 200;
  const xs = Array.from({ length: samples }, (_, i) => xMin + (i * (xMax - xMin)) / (samples - 1));
  const d = xs.map((x, i) => {
    const y = a * x * x + b * x + c;
    const X = xScale(x);
    const Y = yScale(y);
    return `${i === 0 ? 'M' : 'L'}${X},${Y}`;
  }).join(' ');
  curve.setAttribute('d', d);
  g.appendChild(curve);

  // Decision tree predictions (step-ish curve)
  if (predictions && predictions.length) {
    const pth = document.createElementNS(svg.namespaceURI, 'path');
    pth.setAttribute('class', 'prediction');
    const sorted = [...predictions].sort((a, b) => a.x - b.x);
    let d2 = '';
    for (let i = 0; i < sorted.length; i++) {
      const X = xScale(sorted[i].x);
      const Y = yScale(sorted[i].yPred);
      if (i === 0) {
        d2 += `M${X},${Y}`;
      } else {
        d2 += ` H${X}`; // horizontal segment at previous y
        if (sorted[i].yPred !== sorted[i - 1].yPred) d2 += ` V${Y}`; // vertical jump on change
      }
    }
    pth.setAttribute('d', d2);
    g.appendChild(pth);
  }

  // Scatter points
  const ptsG = document.createElementNS(svg.namespaceURI, 'g');
  g.appendChild(ptsG);
  for (const p of points) {
    const circ = document.createElementNS(svg.namespaceURI, 'circle');
    circ.setAttribute('class', 'point');
    circ.setAttribute('cx', xScale(p.x));
    circ.setAttribute('cy', yScale(p.y));
    circ.setAttribute('r', 3);
    circ.setAttribute('aria-label', `x ${p.x.toFixed(2)}, y ${p.y.toFixed(2)}`);
    ptsG.appendChild(circ);
  }
}

// Residuals plotting into a specific target SVG id (right column)
function plotResidualsInto(svgId, points, predictions = null, residualPreds = null) {
  const svg = document.getElementById(svgId);
  const width = 800;
  const height = 200;
  const margin = { top: 12, right: 20, bottom: 30, left: 50 };
  const innerW = width - margin.left - margin.right;
  const innerH = height - margin.top - margin.bottom;
  svg.innerHTML = '';

  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.setAttribute('transform', `translate(${margin.left},${margin.top})`);
  svg.appendChild(g);

  // Nearest-neighbor getter for predictions over grid
  const getPred = predictions && predictions.length ? makeNearestGetter(predictions, 'x', 'yPred') : null;

  const xs = points.map(p => p.x);
  const residuals = points.map(p => {
    const pred = getPred ? getPred(p.x) : p.yTrue;
    return { x: p.x, r: p.y - pred };
  });

  const xMin = Math.min(...xs);
  const xMax = Math.max(...xs);
  const rVals = residuals.map(d => d.r);
  const rAbsMax = Math.max(Math.abs(Math.min(...rVals)), Math.abs(Math.max(...rVals))) || 1;

  const xScale = scaleLinear([xMin, xMax], [0, innerW]);
  const yScale = scaleLinear([-rAbsMax, rAbsMax], [innerH, 0]);

  // Grid (horizontal only) and axes
  const yTicks = niceTicks(-rAbsMax, rAbsMax, 4);
  const gridG = document.createElementNS(svg.namespaceURI, 'g');
  gridG.setAttribute('class', 'grid');
  g.appendChild(gridG);
  for (const yt of yTicks) {
    const y = yScale(yt);
    const line = document.createElementNS(svg.namespaceURI, 'line');
    line.setAttribute('x1', 0);
    line.setAttribute('y1', y);
    line.setAttribute('x2', innerW);
    line.setAttribute('y2', y);
    gridG.appendChild(line);
  }

  const axisG = document.createElementNS(svg.namespaceURI, 'g');
  axisG.setAttribute('class', 'axis');
  g.appendChild(axisG);

  // X axis
  const xAxis = document.createElementNS(svg.namespaceURI, 'line');
  xAxis.setAttribute('x1', 0);
  xAxis.setAttribute('y1', innerH);
  xAxis.setAttribute('x2', innerW);
  xAxis.setAttribute('y2', innerH);
  axisG.appendChild(xAxis);

  const xTicks = niceTicks(xMin, xMax, 6);
  for (const xt of xTicks) {
    const x = xScale(xt);
    const tick = document.createElementNS(svg.namespaceURI, 'line');
    tick.setAttribute('x1', x);
    tick.setAttribute('y1', innerH);
    tick.setAttribute('x2', x);
    tick.setAttribute('y2', innerH + 6);
    axisG.appendChild(tick);

    const label = document.createElementNS(svg.namespaceURI, 'text');
    label.setAttribute('class', 'tick');
    label.setAttribute('x', x);
    label.setAttribute('y', innerH + 20);
    label.setAttribute('text-anchor', 'middle');
    label.textContent = formatTick(xt);
    axisG.appendChild(label);
  }

  // Y axis
  const yAxis = document.createElementNS(svg.namespaceURI, 'line');
  yAxis.setAttribute('x1', 0);
  yAxis.setAttribute('y1', 0);
  yAxis.setAttribute('x2', 0);
  yAxis.setAttribute('y2', innerH);
  axisG.appendChild(yAxis);
  for (const yt of yTicks) {
    const y = yScale(yt);
    const tick = document.createElementNS(svg.namespaceURI, 'line');
    tick.setAttribute('x1', -6);
    tick.setAttribute('y1', y);
    tick.setAttribute('x2', 0);
    tick.setAttribute('y2', y);
    axisG.appendChild(tick);

    const label = document.createElementNS(svg.namespaceURI, 'text');
    label.setAttribute('class', 'tick');
    label.setAttribute('x', -10);
    label.setAttribute('y', y + 4);
    label.setAttribute('text-anchor', 'end');
    label.textContent = formatTick(yt);
    axisG.appendChild(label);
  }

  // Zero baseline
  const zero = document.createElementNS(svg.namespaceURI, 'line');
  zero.setAttribute('class', 'zero-line');
  zero.setAttribute('x1', 0);
  zero.setAttribute('y1', yScale(0));
  zero.setAttribute('x2', innerW);
  zero.setAttribute('y2', yScale(0));
  g.appendChild(zero);

  // Residual scatter
  const ptsG = document.createElementNS(svg.namespaceURI, 'g');
  g.appendChild(ptsG);
  for (const p of residuals) {
    const circ = document.createElementNS(svg.namespaceURI, 'circle');
    circ.setAttribute('class', 'residual-point');
    circ.setAttribute('cx', xScale(p.x));
    circ.setAttribute('cy', yScale(p.r));
    circ.setAttribute('r', 2.5);
    circ.setAttribute('aria-label', `x ${p.x.toFixed(2)}, residual ${p.r.toFixed(2)}`);
    ptsG.appendChild(circ);
  }

  // Residual tree step curve (predicted residuals over grid)
  if (residualPreds && residualPreds.length) {
    const sorted = [...residualPreds].sort((a, b) => a.x - b.x);
    const pth = document.createElementNS(svg.namespaceURI, 'path');
    pth.setAttribute('class', 'residual-prediction');
    let d2 = '';
    for (let i = 0; i < sorted.length; i++) {
      const X = xScale(sorted[i].x);
      const Y = yScale(sorted[i].rPred);
      if (i === 0) {
        d2 += `M${X},${Y}`;
      } else {
        d2 += ` H${X}`;
        if (sorted[i].rPred !== sorted[i - 1].rPred) d2 += ` V${Y}`;
      }
    }
    pth.setAttribute('d', d2);
    g.appendChild(pth);
  }
}

// Create a nearest-neighbor getter over sorted grid predictions
function makeNearestGetter(arr, xKey = 'x', yKey = 'yPred') {
  const sorted = [...arr].sort((a, b) => a[xKey] - b[xKey]);
  const xs = sorted.map(p => p[xKey]);
  return function (x) {
    let lo = 0, hi = xs.length - 1;
    if (x <= xs[0]) return sorted[0][yKey];
    if (x >= xs[hi]) return sorted[hi][yKey];
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const xm = xs[mid];
      if (xm === x) return sorted[mid][yKey];
      if (xm < x) lo = mid + 1; else hi = mid - 1;
    }
    const i = Math.max(1, lo);
    const x0 = xs[i - 1], x1 = xs[i];
    return Math.abs(x - x0) <= Math.abs(x - x1) ? sorted[i - 1][yKey] : sorted[i][yKey];
  };
}

async function init() {
  const btn = document.getElementById('regenerateBtn');

  async function loadOffline() {
    try {
      const [{ dataset }, { predictions }, { residualPredictions }, { trainPreds }, { residualPredictions2 }] = await Promise.all([
        import('./data.js'),
        import('./predictions.js'),
        import('./residual_predictions.js'),
        import('./train_preds.js'),
        import('./residual_predictions2.js'),
      ]);
      return { dataset, predictions, residualPredictions, trainPreds, residualPredictions2 };
    } catch {
      return null;
    }
  }

  async function refresh() {
    const offline = await loadOffline();
    if (offline) {
      const data = offline.dataset;
      const preds1 = [...offline.predictions].sort((a, b) => a.x - b.x);
      const resPreds = [...offline.residualPredictions].sort((a, b) => a.x - b.x);
      const res2Preds = [...offline.residualPredictions2].sort((a, b) => a.x - b.x);
      // Build cumulative predictions on the grid: yhat2 = yhat1 + rhat2
      const preds2 = preds1.map((p, idx) => ({ x: p.x, yPred: p.yPred + (resPreds[idx] ? resPreds[idx].rPred : 0) }));
      const preds3 = preds1.map((p, idx) => ({ x: p.x, yPred: p.yPred + (resPreds[idx] ? resPreds[idx].rPred : 0) + (res2Preds[idx] ? res2Preds[idx].r2Pred : 0) }));
      // Build maps for exact per-point predictions
      const perPoint = new Map(offline.trainPreds.map(tp => [Number(tp.x.toFixed(6)), tp]));

      // Left column (original dataset with fits)
      plotInto('plot-l1', data, undefined, preds1);
      plotInto('plot-l2', data, undefined, preds2);
      plotInto('plot-l3', data, undefined, preds3);
      // Stage 3 residuals against cumulative yhat3
      const preds3Getter = (function () {
        if (perPoint.size) {
          return (x) => {
            const key = Number(x.toFixed(6));
            const rec = perPoint.get(key);
            if (rec) return rec.yhat3;
            return null;
          };
        }
        const nearest = makeNearestGetter(preds3, 'x', 'yPred');
        return (x) => nearest(x);
      })();
      const preds3ForResiduals = data.map(p => ({ x: p.x, yPred: preds3Getter(p.x) ?? p.y }));
      plotResidualsInto('resid-l3', data, preds3ForResiduals, null);

      // Right column (residuals)
      // For stage 1 residuals, compute r = y - yhat1(x)
      plotResidualsInto('resid-l1', data, preds1, resPreds);
      // For stage 2 residuals, compute r = y - (yhat1(x)+rhat2(x)); prefer exact per-point when available
      const preds2Getter = (function () {
        if (perPoint.size) {
          return (x) => {
            const key = Number(x.toFixed(6));
            const rec = perPoint.get(key);
            if (rec) return rec.yhat2;
            return null;
          };
        }
        const nearest = makeNearestGetter(preds2, 'x', 'yPred');
        return (x) => nearest(x);
      })();
      // Compute residuals against cumulative prediction using a synthetic predictions array
  const preds2ForResiduals = data.map(p => ({ x: p.x, yPred: preds2Getter(p.x) ?? p.y }));
  const res2PredsForPlot = res2Preds.map(p => ({ x: p.x, rPred: p.r2Pred }));
  plotResidualsInto('resid-l2', data, preds2ForResiduals, res2PredsForPlot);
    } else {
      const data = generateNoisyQuadratic({ n: 150, noiseStd: 1.0 });
      plotInto('plot-l1', data);
      plotInto('plot-l2', data);
      plotInto('plot-l3', data);
      plotResidualsInto('resid-l1', data, null, null);
      plotResidualsInto('resid-l2', data, null, null);
      plotResidualsInto('resid-l3', data, null, null);
    }
  }

  btn.addEventListener('click', refresh);
  refresh();
}

window.addEventListener('DOMContentLoaded', init);
