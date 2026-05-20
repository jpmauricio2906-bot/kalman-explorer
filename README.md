# ◈ Kalman Filter Explorer

Interactive step-by-step visualization of the Kalman Filter algorithm — including the RTS smoother.

## What it covers

| Phase | Description |
|---|---|
| **① Predict** | Projects state and covariance forward: `x̂⁻ₖ = x̂ₖ₋₁`, `P⁻ₖ = Pₖ₋₁ + Q` |
| **② Update** | Computes Kalman gain K, innovation ν, corrects estimate and shrinks covariance |
| **③ Smooth** | RTS backward pass: non-causal smoother with `P_smooth ≤ P_filter` |

Every step shows **all five equations with actual numeric values substituted in**.

## Features

- 4 scenarios: Random Walk, Sine Wave, Step Signal, Constant
- Live sliders for Q (process noise), R (measurement noise), P₀ (initial covariance), N (steps)
- Click any chart point **or use ← → keys** to inspect any step
- Kalman Gain gauge (model trust ↔ measurement trust)
- Kalman Gain history chart + Covariance history chart
- Toggle True State / Smoothed estimate visibility
- Quick Reference panel explaining K, ν, P convergence, Filter vs Smoother

## Run locally

```bash
npm install
npm run dev
```

## Deploy to Vercel

### Option A — Vercel CLI
```bash
npm install -g vercel
vercel
```

### Option B — GitHub + Vercel Dashboard
1. Push this folder to a GitHub repository
2. Go to [vercel.com](https://vercel.com) → New Project → Import your repo
3. Framework preset: **Vite** (auto-detected)
4. Build command: `npm run build`
5. Output directory: `dist`
6. Click Deploy

## Tech stack

- React 18 + Vite 5
- Recharts 2 (LineChart, ReferenceDot)
- Pure CSS-in-JS (no external UI library)

## The Model

The explorer implements a **scalar Kalman filter** (1D state, identity matrices):

```
State model:   xₖ = xₖ₋₁ + wₖ,   wₖ ~ N(0, Q)
Obs model:     zₖ = xₖ + vₖ,      vₖ ~ N(0, R)
```

Predict:  `x̂⁻ₖ = x̂ₖ₋₁`   `P⁻ₖ = Pₖ₋₁ + Q`

Update:   `Kₖ = P⁻ₖ/(P⁻ₖ+R)`   `νₖ = zₖ − x̂⁻ₖ`   `x̂ₖ = x̂⁻ₖ + Kₖνₖ`   `Pₖ = (1−Kₖ)P⁻ₖ`

RTS smoother (backward):  `Aₖ = Pₖ/P⁻ₖ₊₁`   `x̂ˢₖ = x̂ₖ + Aₖ(x̂ˢₖ₊₁ − x̂⁻ₖ₊₁)`
