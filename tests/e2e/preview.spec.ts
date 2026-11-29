import { expect, test, type Page } from '@playwright/test';
import { addFromLibrary } from './helpers';

const view = (page: Page) =>
  page.getByTestId('world').evaluate((el) => {
    const m = new DOMMatrix(getComputedStyle(el).transform);
    return { x: m.e, y: m.f, zoom: m.a };
  });

test.use({ viewport: { width: 1440, height: 900 } });

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await expect(page.getByTestId('viewport')).toHaveAttribute('data-fitted', 'true');
});

test('Preview looks like Preview, zooms to the page, switches the library off and Esc returns', async ({
  page,
}) => {
  await addFromLibrary(page, 'heading', 'Heading 1');
  await page.getByRole('button', { name: 'Zoom to fit' }).click();
  const before = await view(page);
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  await expect(page.getByText('Previewing · Esc to edit')).toBeVisible();
  await expect(page.getByTestId('viewport')).toHaveClass(/viewport--preview/);
  await expect(page.getByRole('complementary', { name: 'Component library' })).toHaveAttribute(
    'inert',
    '',
  );
  await expect(page.getByText(/Previewing: the library is off/)).toBeVisible();
  expect((await view(page)).zoom).toBeGreaterThan(0.3);

  await page.keyboard.press('Escape');
  await expect(page.getByText('Previewing · Esc to edit')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Edit', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  const after = await view(page);
  expect(after.zoom).toBeCloseTo(before.zoom, 3);
  expect(after.x).toBeCloseTo(before.x, 0);
});

test('Preview and Present tooltips say how they differ', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Preview', exact: true })).toHaveAttribute(
    'title',
    /Present is full screen/,
  );
  await expect(page.getByRole('button', { name: /Present/ })).toHaveAttribute(
    'title',
    /Preview stays in the editor/,
  );
});

for (const width of [900, 1024, 1280, 1440, 1920]) {
  test(`a toast clears the zoom cluster, the hint and the panels at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.getByRole('button', { name: 'File' }).click();
    await page.getByRole('menuitem', { name: /Sample: Licence renewal/ }).click();
    const toast = page.locator('.toast');
    await expect(toast).toBeVisible();
    const boxes = await page.evaluate(() => {
      const r = (s: string) => document.querySelector(s)?.getBoundingClientRect() ?? null;
      const pick = (b: DOMRect | null) =>
        b ? { l: b.left, r: b.right, t: b.top, b: b.bottom } : null;
      return {
        toast: pick(r('.toast')),
        zoom: pick(r('.zoom-controls')),
        hint: pick(r('.canvas-hint:not([style*="display: none"])')),
        left: pick(r('.left')),
        right: pick(r('.properties')),
      };
    });
    type Box = { l: number; r: number; t: number; b: number } | null;
    const hit = (a: Box, b: Box) => a && b && a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
    expect(hit(boxes.toast, boxes.zoom)).toBeFalsy();
    if (boxes.hint && (await page.locator('.canvas-hint').isVisible()))
      expect(hit(boxes.toast, boxes.hint)).toBeFalsy();
    if (width >= 900 && boxes.left && boxes.left.r > boxes.left.l) {
      expect(hit(boxes.toast, boxes.left)).toBeFalsy();
      expect(hit(boxes.toast, boxes.right)).toBeFalsy();
    }
  });
}
