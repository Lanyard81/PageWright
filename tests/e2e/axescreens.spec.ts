import { expect, test, type Page } from '@playwright/test';
import { runAxe } from './axe';

/** Screens that earlier axe runs never reached: a loaded sample with a hero selected, and the Images group. */
const SCREENS: [string, (p: Page) => Promise<void>][] = [
  [
    'the Licence renewal sample with the hero selected',
    async (p) => {
      await p.getByRole('button', { name: 'File' }).click();
      await p.getByRole('menuitem', { name: /Sample: Licence renewal/ }).click();
      await p.waitForTimeout(800);
      await p
        .frameLocator('iframe.frame__iframe')
        .first()
        .locator('.nsw-hero-banner')
        .first()
        .click();
    },
  ],
  [
    'Properties scrolled to Images',
    async (p) => {
      await p.getByRole('button', { name: 'File' }).click();
      await p.getByRole('menuitem', { name: /Sample: Licence renewal/ }).click();
      await p.waitForTimeout(800);
      await p
        .frameLocator('iframe.frame__iframe')
        .first()
        .locator('.nsw-hero-banner')
        .first()
        .click();
      const images = p.locator('.prop-section__title', { hasText: 'Images' });
      await images.first().scrollIntoViewIfNeeded();
    },
  ],
];

for (const look of ['glass', 'flat'])
  for (const theme of ['dark', 'light'])
    for (const [name, setup] of SCREENS)
      test(`axe finds no serious problems: ${name} (${look} ${theme})`, async ({ page }) => {
        await page.addInitScript(
          ([t, l]) => {
            localStorage.setItem('pagewright.theme', t!);
            localStorage.setItem('pagewright.look', l!);
          },
          [theme, look],
        );
        await page.goto('./');
        await expect(page.getByTestId('viewport')).toHaveAttribute('data-fitted', 'true');
        await setup(page);
        await page.waitForTimeout(400);
        const v = (await runAxe(page)).filter(
          (x) => x.impact === 'critical' || x.impact === 'serious',
        );
        expect(
          v.map(
            (x) =>
              `${x.id}: ${x.nodes
                .map((n) => JSON.stringify(n.target))
                .join(', ')
                .slice(0, 300)}`,
          ),
        ).toEqual([]);
      });
