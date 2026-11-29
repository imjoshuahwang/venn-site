import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mouPathFor, afterPasswordPath } from './journey.ts';
import { nextOnboardingPath, type OnboardingState } from './onboarding.ts';

test('the MOU step splits by age: signature plus parent co-sign under 18, click-through agree at 18+', () => {
  assert.equal(mouPathFor(true), '/portal/mou/minor');
  assert.equal(mouPathFor(false), '/portal/mou/agree');
});

test('onboarding sends an adult to the agree page until the MOU is done, and then on', () => {
  const s: OnboardingState = { required: true, profileDone: true, contactDone: false, minor: false, mouDone: false, adultMou: true };
  assert.equal(nextOnboardingPath({ ...s, adultMou: false }), null); // prod: sign_mou takes cohort results only, so adults skip it
  assert.equal(nextOnboardingPath(s), '/portal/mou/agree');
  assert.equal(nextOnboardingPath({ ...s, mouDone: true }), null);
  assert.equal(nextOnboardingPath({ ...s, minor: true }), '/portal/mou/minor');
});

test('after the password: onboarding when unfinished, else the requested page (the seam for the account-created notice)', () => {
  assert.equal(afterPasswordPath('/portal/onboarding/profile', '/portal'), '/portal/onboarding/profile');
  assert.equal(afterPasswordPath(null, '/portal'), '/portal');
});
