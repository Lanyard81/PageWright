import { describe, expect, it } from 'vitest';
import { pageLinks } from '../src/canvas/LinkBadges';
import { renderFrameHtml } from '../src/layout/render';
import type { DocNode } from '../src/store/types';

const comp = (id: string, props: Record<string, unknown> = {}): DocNode => ({
  id,
  type: 'component',
  componentId: 'button',
  variant: 'dark',
  props,
  text: {},
});

describe('pageLinks', () => {
  const nodes: Record<string, DocNode> = {
    s: { id: 's', type: 'section', children: ['a', 'b', 'c', 'd'] },
    a: comp('a', { goto: 'f2' }),
    b: comp('b', { goto: 'gone' }),
    c: comp('c'),
    d: { ...comp('d', { goto: 'f3' }), hidden: true },
  };
  it('lists items that go to an existing page, in order, skipping hidden and dangling links', () => {
    expect(pageLinks(nodes, ['s'], new Set(['f1', 'f2', 'f3']))).toEqual([
      { nodeId: 'a', to: 'f2' },
    ]);
  });
  it('never puts a tag into the page markup', () => {
    expect(renderFrameHtml(nodes, ['s'])).not.toContain('link-badge');
  });
});
