import { expect, test } from '@playwright/test';
import { runAxe } from './axe';

for (const width of [1024, 1280, 1440]) {
  test.describe(`${width} wide`, () => {
    test.use({ viewport: { width, height: 800 } });

    test('all four left tabs are visible, flat, inside the panel and axe-clean', async ({
      page,
    }) => {
      await page.goto('./');
      await expect(page.getByTestId('viewport')).toHaveAttribute('data-fitted', 'true');
      const list = page.getByRole('tablist', { name: 'Left panel' });
      for (const name of ['Library', 'Templates', 'Layers', 'Comments']) {
        const tab = list.getByRole('tab', { name });
        await expect(tab).toBeVisible();
        await tab.click();
        await expect(tab).toHaveAttribute('aria-selected', 'true');
        const violations = (await runAxe(page)).filter(
          (v) => v.impact === 'critical' || v.impact === 'serious',
        );
        expect(
          violations.map(
            (v) => `${v.id}: ${v.nodes.map((n) => JSON.stringify(n.target)).join(', ')}`,
          ),
        ).toEqual([]);
      }
      await expect(page.getByRole('tablist')).toHaveCount(1);
      const inside = await page.evaluate(() => {
        const panel = document.querySelector('.left')!.getBoundingClientRect();
        return [...document.querySelectorAll('.left [role=tab]')].every((t) => {
          const r = t.getBoundingClientRect();
          return r.left >= panel.left - 0.5 && r.right <= panel.right + 0.5;
        });
      });
      expect(inside).toBe(true);
    });

    test('arrow keys, Home and End move between the tabs with one Tab stop', async ({ page }) => {
      await page.goto('./');
      await page.getByRole('tab', { name: 'Library' }).focus();
      await page.keyboard.press('ArrowRight');
      await expect(page.getByRole('tab', { name: 'Templates' })).toBeFocused();
      await page.keyboard.press('End');
      await expect(page.getByRole('tab', { name: 'Comments' })).toBeFocused();
      await page.keyboard.press('Home');
      await expect(page.getByRole('tab', { name: 'Library' })).toBeFocused();
      const stops = await page
        .locator('.left [role=tab]')
        .evaluateAll((els) => els.filter((e) => (e as HTMLElement).tabIndex === 0).length);
      expect(stops).toBe(1);
    });
  });
}
