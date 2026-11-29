// Shared two-step sign-in for the e2e specs: email, Next, then password with Turnstile (test keys), then Sign in.
export async function signIn(page, base, email, password) {
  await page.goto(`${base}/portal/login`);
  await page.fill('input[name=email]', email);
  await page.locator('[data-slide][data-pos="current"] [data-next]').click();
  await page.locator('input[name=password]').waitFor({ state: 'visible' });
  await page.fill('input[name=password]', password);
  await page.waitForFunction(() => document.querySelector('input[name="cf-turnstile-response"]')?.value);
  await page.locator('[data-slide][data-pos="current"] [data-next]').click();
}
