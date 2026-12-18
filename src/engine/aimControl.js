/**
 * Smooth, low-sensitivity Brawl Stars twin-stick aim math.
 * - Uses a wide travel radius (default 96px) + 14px deadzone so small thumb movements
 *   produce gentle, controlled aim shifts instead of snapping to full deflection.
 * - Uses a progressive response curve (exponent 1.45) for fine precision near center.
 */
export const AIM_STICK_MAX_RADIUS = 96;
export const AIM_STICK_DEADZONE = 14;
export const MOVE_STICK_MAX_RADIUS = 58;

export function computeAimStick(rawDx, rawDy, maxRadius = AIM_STICK_MAX_RADIUS, deadzone = AIM_STICK_DEADZONE) {
  const dist = Math.hypot(rawDx, rawDy);
  if (dist <= deadzone) {
    return {
      activeAim: false,
      magnitude: 0,
      angle: 0,
      normX: 0,
      normY: 0,
      visualX: rawDx * 0.35,
      visualY: rawDy * 0.35,
    };
  }

  const effectiveDist = Math.min(maxRadius - deadzone, dist - deadzone);
  const linear = effectiveDist / Math.max(1, maxRadius - deadzone); // 0..1
  // Progressive curve: small movements stay gentle & precise, full drag reaches 100%
  const magnitude = Math.pow(linear, 1.45);
  const angle = Math.atan2(rawDy, rawDx);

  // Clamp visual thumb knob neatly inside the on-screen button (26px)
  const visualMax = 26;
  const visualDist = Math.min(visualMax, linear * visualMax);

  return {
    activeAim: true,
    magnitude,
    angle,
    normX: Math.cos(angle) * magnitude,
    normY: Math.sin(angle) * magnitude,
    visualX: Math.cos(angle) * visualDist,
    visualY: Math.sin(angle) * visualDist,
  };
}

/**
 * Shortest-arc angle interpolation to eliminate jittery aim snapping.
 */
export function lerpAngle(current, target, factor = 0.32) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * factor;
}
