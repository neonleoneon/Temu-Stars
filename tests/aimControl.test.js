import { describe, it, expect } from 'vitest';
import {
  AIM_STICK_DEADZONE,
  AIM_STICK_MAX_RADIUS,
  computeAimStick,
  lerpAngle,
} from '../src/engine/aimControl.js';

describe('aimControl low-sensitivity twin-stick math', () => {
  it('ignores tiny thumb jitters inside the deadzone', () => {
    const inside = computeAimStick(8, -6);
    expect(inside.activeAim).toBe(false);
    expect(inside.magnitude).toBe(0);
    expect(inside.normX).toBe(0);
    expect(inside.normY).toBe(0);

    const exactEdge = computeAimStick(AIM_STICK_DEADZONE, 0);
    expect(exactEdge.activeAim).toBe(false);
    expect(exactEdge.magnitude).toBe(0);
  });

  it('produces a gentle, low-sensitivity aim response for small thumb movements', () => {
    // Moving 25px right (just 11px past the 14px deadzone on a 96px radius)
    const gentle = computeAimStick(25, 0);
    expect(gentle.activeAim).toBe(true);
    expect(gentle.angle).toBeCloseTo(0, 5);
    // Progressive curve keeps small drag well below 15% of max range
    expect(gentle.magnitude).toBeGreaterThan(0);
    expect(gentle.magnitude).toBeLessThan(0.15);
    expect(gentle.visualX).toBeLessThan(8);
  });

  it('reaches full magnitude at max radius and clamps visual knob cleanly', () => {
    const full = computeAimStick(AIM_STICK_MAX_RADIUS, 0);
    expect(full.activeAim).toBe(true);
    expect(full.magnitude).toBeCloseTo(1, 5);
    expect(full.normX).toBeCloseTo(1, 5);
    expect(full.visualX).toBeLessThanOrEqual(26);

    const overdrag = computeAimStick(220, 0);
    expect(overdrag.magnitude).toBeCloseTo(1, 5);
    expect(overdrag.visualX).toBeCloseTo(26, 5);
  });

  it('smoothly interpolates angles across the ±PI wrap-around boundary', () => {
    const start = Math.PI - 0.1;
    const target = -Math.PI + 0.1; // 0.2 rad across the boundary
    const next = lerpAngle(start, target, 0.5);
    // Should wrap cleanly toward PI (approx Math.PI), NOT swing back through 0
    expect(Math.abs(next)).toBeGreaterThan(3.0);
  });
});
