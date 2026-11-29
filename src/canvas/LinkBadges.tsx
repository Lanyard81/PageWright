import { useEffect, useMemo, useState } from 'react';
import { Icon } from '../app/Icon';
import { nodeLabel } from '../layout/labels';
import { useStore } from '../store/store';
import type { DocNode } from '../store/types';
import { getFrameElement, nodeRect } from './registry';

/** The items on a page that go to another page when clicked in Preview, in reading order. */
export function pageLinks(
  nodes: Record<string, DocNode>,
  root: string[],
  frameIds: ReadonlySet<string>,
): { nodeId: string; to: string }[] {
  const out: { nodeId: string; to: string }[] = [];
  const walk = (id: string) => {
    const n = nodes[id];
    if (!n || n.hidden) return;
    const to = n.props?.goto;
    if (n.type === 'component' && typeof to === 'string' && frameIds.has(to))
      out.push({ nodeId: id, to });
    for (const c of n.children ?? []) walk(c);
  };
  root.forEach(walk);
  return out;
}

/** Make the Go to page control of the selected item visible and focused in Properties. */
export function revealLinkControl(): void {
  const s = useStore.getState();
  if (!s.panels.right) s.togglePanel('right');
  const go = (tries: number) => {
    const el = document.querySelector<HTMLElement>(
      'aside[aria-label=Properties] [aria-label="Go to page"]',
    );
    if (el) {
      el.scrollIntoView({ block: 'center' });
      el.focus();
    } else if (tries > 0) requestAnimationFrame(() => go(tries - 1));
  };
  requestAnimationFrame(() => go(10));
}

interface Badge {
  nodeId: string;
  right: number;
  top: number;
  target: string;
}

/**
 * A small tag on every item that links to another page ("→ Apply"), drawn over the frame in the editor
 * document, so it never becomes part of the page's markup or its exports.
 */
export function LinkBadges({ frameId, layoutKey }: { frameId: string; layoutKey: string }) {
  const nodes = useStore((s) => s.doc.nodes);
  const frames = useStore((s) => s.doc.frames);
  const frame = frames.find((f) => f.id === frameId);
  const [badges, setBadges] = useState<Badge[]>([]);
  const links = useMemo(
    () => pageLinks(nodes, frame?.root ?? [], new Set(frames.map((f) => f.id))),
    [nodes, frame?.root, frames],
  );
  const names = useMemo(() => new Map(frames.map((f) => [f.id, f.name])), [frames]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      const idoc = getFrameElement(frameId)?.contentDocument;
      const width = frame?.width ?? 0;
      if (!idoc) return setBadges([]);
      setBadges(
        links.flatMap((l) => {
          const r = nodeRect(idoc, l.nodeId);
          return r && r.width > 0
            ? [
                {
                  nodeId: l.nodeId,
                  right: width - r.right,
                  top: r.top,
                  target: names.get(l.to) ?? '',
                },
              ]
            : [];
        }),
      );
    });
    return () => cancelAnimationFrame(raf);
  }, [frameId, links, names, layoutKey, frame?.width]);

  return (
    <div className="overlay link-badges" data-testid="link-badges">
      {badges.map((b) => (
        <button
          key={b.nodeId}
          className="link-badge"
          style={{ right: b.right, top: b.top, ['--fw' as string]: frame?.width }}
          title={`Goes to ${b.target}. Click to change the link.`}
          aria-label={`${nodeLabel(nodes[b.nodeId])} goes to ${b.target}. Change link`}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            useStore.getState().selectNode(frameId, b.nodeId);
            revealLinkControl();
          }}
        >
          <Icon name="arrow-right" size={12} />
          <span className="link-badge__name">{b.target}</span>
        </button>
      ))}
    </div>
  );
}
