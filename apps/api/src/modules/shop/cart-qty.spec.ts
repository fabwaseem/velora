import { describe, expect, it } from 'vitest';
import { clampCartQty, mergedQty } from './cart.service.js';

describe('cart qty clamp (frontend store parity: 1..9)', () => {
  it('clampCartQty clamps into 1..9', () => {
    expect(clampCartQty(0)).toBe(1);
    expect(clampCartQty(-3)).toBe(1);
    expect(clampCartQty(1)).toBe(1);
    expect(clampCartQty(5)).toBe(5);
    expect(clampCartQty(9)).toBe(9);
    expect(clampCartQty(10)).toBe(9);
    expect(clampCartQty(99)).toBe(9);
  });

  it('mergedQty adds then clamps at 9 (existing + qty max 9)', () => {
    expect(mergedQty(2, 3)).toBe(5);
    expect(mergedQty(8, 1)).toBe(9);
    expect(mergedQty(8, 5)).toBe(9);
    expect(mergedQty(9, 9)).toBe(9);
  });
});
