import { describe, it, expect } from 'vitest';
import pkg from '../package.json' with { type: 'json' };
import { APP_NAME, APP_VERSION, DISPLAY_VERSION } from '../src/version.js';

describe('Version metadata', () => {
  it('matches package.json version', () => {
    expect(APP_VERSION).toBe(pkg.version);
  });

  it('uses valid semver and formats DISPLAY_VERSION with v prefix', () => {
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
    expect(DISPLAY_VERSION).toBe(`v${APP_VERSION}`);
    expect(APP_NAME).toBe('TEMU STARS');
  });
});
