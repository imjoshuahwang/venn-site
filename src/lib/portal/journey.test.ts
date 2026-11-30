import { test } from 'node:test';
import assert from 'node:assert/strict';
import { afterPasswordPath } from './journey.ts';
import { nextOnboardingPath, type OnboardingState } from './onboarding.ts';

test('onboarding sends a student, adult or minor, to the agree page until the MOU is done, and then on', () => {
  const s: OnboardingState = { required: true, profileDone: true, contactDone: false, minor: false, mouDone: false, adultMou: true };
  assert.equal(nextOnboardingPath({ ...s, adultMou: false }), null); // prod: sign_mou takes cohort results only, so adults skip it
  assert.equal(nextOnboardingPath(s), '/portal/mou/agree');
  assert.equal(nextOnboardingPath({ ...s, mouDone: true }), null);
  assert.equal(nextOnboardingPath({ ...s, minor: true }), '/portal/mou/agree'); // minors sign alone, same page
});

test('after the password: onboarding when unfinished, else the requested page (the seam for the account-created notice)', () => {
  assert.equal(afterPasswordPath('/portal/onboarding/profile', '/portal'), '/portal/onboarding/profile');
  assert.equal(afterPasswordPath(null, '/portal'), '/portal');
});
