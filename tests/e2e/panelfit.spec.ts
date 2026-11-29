import { expect, test, type Page } from '@playwright/test';

/** Anything inside Properties whose right edge is past the panel's. */
async function overflowing(page: Page) {
  return page.evaluate(() => {
    const panel = document.querySelector('aside[aria-label=Properties]')!;
    const limit = panel.getBoundingClientRect().right + 0.5;
    const out: string[] = [];
    for (const el of panel.querySelectorAll<HTMLElement>('*')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (el.closest('.swatches, select')) continue;
      if (r.right > limit)
        out.push(
          `${el.tagName.toLowerCase()}.${el.className} "${(el.textContent ?? '').trim().slice(0, 24)}" +${Math.round(r.right - limit)}`,
        );
    }
    return out;
  });
}

const addPage = async (page: Page, kit: 'NSW' | 'SharePoint' | 'Simple') => {
  await page.getByRole('button', { name: 'Add page' }).click();
  await page
    .getByRole('group', { name: 'Style kit for the new page' })
    .getByRole('button', { name: kit })
    .click();
  await page.getByRole('menuitem', { name: /Desktop/ }).click();
};

for (const width of [1024, 1280, 1440]) {
  test.describe(`${width} wide`, () => {
    test.use({ viewport: { width, height: 900 } });
    test.beforeEach(async ({ page }) => {
      await page.goto('./');
      await expect(page.getByTestId('viewport')).toHaveAttribute('data-fitted', 'true');
    });

    test('nothing in Properties runs past the panel (NSW)', async ({ page }) => {
      await page.getByLabel('Search components').fill('callout');
      await page.getByTestId('component-callout').getByRole('button').first().click();
      await expect(page.getByRole('button', { name: /^Delete callout/ })).toBeVisible();
      expect(await overflowing(page)).toEqual([]);
      await page.locator('.frame__label').first().click();
      expect(await overflowing(page)).toEqual([]);
    });

    for (const [kit, id] of [
      ['SharePoint', 'sp-text'],
      ['Simple', 'sk-heading'],
    ] as const)
      test(`nothing in Properties runs past the panel (${kit})`, async ({ page }) => {
        await addPage(page, kit);
        await page.getByTestId(`component-${id}`).getByRole('button').first().click();
        await expect(page.getByRole('button', { name: /^Delete / }).last()).toBeVisible();
        expect(await overflowing(page)).toEqual([]);
        await page.locator('.frame__label').last().click();
        expect(await overflowing(page)).toEqual([]);
      });
  });
}
