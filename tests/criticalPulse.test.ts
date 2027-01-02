import assert from 'node:assert/strict';
import { test } from 'vitest';
import { shouldPulseCriticalPin } from '../src/utils/criticalPulse';

test('pulses only unresolved critical incidents', () => {
  assert.equal(shouldPulseCriticalPin({ severity: 'critical', status: 'reported' }), true);
  assert.equal(shouldPulseCriticalPin({ severity: 'critical', status: 'in_progress' }), true);
  assert.equal(shouldPulseCriticalPin({ severity: 'critical', status: 'resolved' }), false);
  assert.equal(shouldPulseCriticalPin({ severity: 'high', status: 'reported' }), false);
  assert.equal(shouldPulseCriticalPin({ severity: 'medium', status: 'verified' }), false);
  assert.equal(shouldPulseCriticalPin({ severity: 'low', status: 'dispatched' }), false);
});
