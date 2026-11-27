// Make 24 solver + hand catalogue (exact fraction arithmetic, so 8 ÷ (3 − 8 ÷ 3) is found).
import { frac, F } from './number-combine.js';

/**
 * Difficulty of the easiest solution:
 *   0 = only + − × with whole numbers, 1 = needs ÷ (whole intermediates), 2 = needs a fraction along the way.
 * Returns { tier, expr } or null when the hand has no solution.
 */
export function solve(nums, target = 24) {
  const goal = frac(target);
  let best = null;
  // precedence-aware printing: + − = 1, × ÷ = 2, number = 3
  const L = (it, P) => (it.prec < P ? `(${it.expr})` : it.expr);
  const R = (it, P, strict) => (it.prec < P || (strict && it.prec === P) ? `(${it.expr})` : it.expr);
  const rec = (items) => {
    if (best && best.tier === 0) return;
    if (items.length === 1) {
      const it = items[0];
      if (F.eq(it.v, goal) && (!best || it.tier < best.tier)) best = { tier: it.tier, expr: it.expr };
      return;
    }
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i], b = items[j];
        const rest = items.filter((_, k) => k !== i && k !== j);
        const base = Math.max(a.tier, b.tier);
        const cands = [
          [F.add(a.v, b.v), () => `${L(a, 1)} + ${R(b, 1)}`, 0, 1],
          [F.mul(a.v, b.v), () => `${L(a, 2)} × ${R(b, 2)}`, 0, 2],
          [F.sub(a.v, b.v), () => `${L(a, 1)} − ${R(b, 1, true)}`, 0, 1],
          [F.sub(b.v, a.v), () => `${L(b, 1)} − ${R(a, 1, true)}`, 0, 1],
          [F.div(a.v, b.v), () => `${L(a, 2)} ÷ ${R(b, 2, true)}`, 1, 2],
          [F.div(b.v, a.v), () => `${L(b, 2)} ÷ ${R(a, 2, true)}`, 1, 2],
        ];
        for (const [v, mk, t, prec] of cands) {
          if (!v) continue;
          const tier = Math.max(base, t, F.isInt(v) ? 0 : 2);
          if (best && tier >= best.tier) continue;
          rec([...rest, { v, expr: mk(), tier, prec }]);
          if (best && best.tier === 0) return;
        }
      }
    }
  };
  rec(nums.map((n) => ({ v: frac(n), expr: String(n), tier: 0, prec: 3 })));
  return best;
}

/**
 * Deal a random solvable hand of the wanted tier (falls back to an easier tier if it's slow to find).
 * `seen` is a Set of hand keys to avoid repeats within a game.
 */
export function dealHand(rng, { tier, max, seen = new Set() }) {
  for (let t = tier; t >= 0; t--) {
    const tries = t === 2 ? 700 : 300;
    for (let i = 0; i < tries; i++) {
      const nums = [rng.int(1, max), rng.int(1, max), rng.int(1, max), rng.int(1, max)];
      const key = nums.slice().sort((x, y) => x - y).join(',');
      if (seen.has(key)) continue;
      const s = solve(nums);
      if (s && s.tier === t) { seen.add(key); return { nums, tier: t, expr: s.expr }; }
    }
  }
  return { nums: [3, 3, 8, 8], tier: 2, expr: '8 ÷ (3 − 8 ÷ 3)' };
}
