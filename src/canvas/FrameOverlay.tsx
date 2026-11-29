import { useEffect, useRef, useState } from 'react';
import { isDraggable } from '../layout/ops';
import { nodeLabel } from '../layout/labels';
import { useStore } from '../store/store';
import { beginPendingDrag } from './drag';
import { GUIDES_EVENT, OVERLAY_REFRESH, startFreeGesture, type GuidesDetail } from './freeform';
import type { Guide } from '../layout/guides';
import { getFrameElement, nodeRect } from './registry';

interface Props {
  frameId: string;
  /** Anything that can move boxes: re-measure when it changes. */
  layoutKey: string;
}

function place(el: HTMLElement | null, rect: DOMRect | null) {
  if (!el) return;
  if (!rect) {
    el.style.display = 'none';
    return;
  }
  el.style.display = 'block';
  el.style.left = `${rect.left}px`;
  el.style.top = `${rect.top}px`;
  el.style.width = `${rect.width}px`;
  el.style.height = `${rect.height}px`;
}

/** Pan the canvas just far enough that a box inside a frame is on screen (its top, if it is taller than the window). */
function revealRect(frameId: string, rect: DOMRect): void {
  const iframe = getFrameElement(frameId);
  const canvas = document.getElementById('canvas');
  if (!iframe || !canvas || !iframe.offsetWidth) return;
  const ir = iframe.getBoundingClientRect();
  const k = ir.width / iframe.offsetWidth;
  const vp = canvas.getBoundingClientRect();
  const margin = 48;
  const top = ir.top + rect.top * k;
  const bottom = ir.top + rect.bottom * k;
  const left = ir.left + rect.left * k;
  const right = ir.left + rect.right * k;
  let dy = 0;
  if (top < vp.top + margin || bottom - top > vp.height - margin * 2) dy = vp.top + margin - top;
  else if (bottom > vp.bottom - margin) dy = vp.bottom - margin - bottom;
  let dx = 0;
  if (left < vp.left + margin) dx = vp.left + margin - left;
  else if (right > vp.right - margin && right - left <= vp.width - margin * 2)
    dx = vp.right - margin - right;
  if (!dx && !dy) return;
  const s = useStore.getState();
  s.setView({ ...s.doc.view, x: s.doc.view.x + dx, y: s.doc.view.y + dy });
}

/**
 * Editor chrome drawn over a frame: hover outline, selection box with a drag handle, and the
 * drop indicator. It lives in the editor document, not inside the frame, so it can never change
 * how a mockup looks. Boxes are positioned straight on the DOM to avoid re-rendering on every move.
 */
export function FrameOverlay({ frameId, layoutKey }: Props) {
  const hoverRef = useRef<HTMLDivElement>(null);
  const selectRef = useRef<HTMLDivElement>(null);
  const lastRevealed = useRef<string | null>(null);
  const mode = useStore((s) => s.mode);
  const selectedId = useStore((s) => (s.selectedFrameId === frameId ? s.selectedNodeId : null));
  const hoverId = useStore((s) => (s.hover?.frameId === frameId ? s.hover.nodeId : null));
  const dragging = useStore((s) => s.drag !== null);
  const drop = useStore((s) => (s.dropTarget?.frameId === frameId ? s.dropTarget : null));
  const replacing = useStore((s) => s.templateDrop?.frameId === frameId);
  const node = useStore((s) => (selectedId ? s.doc.nodes[selectedId] : undefined));
  const label = nodeLabel(node);
  const movable = !!node && isDraggable(node);
  const editing = useStore((s) => s.editing?.frameId === frameId);
  const edit = mode === 'edit' && !editing;
  const free = useStore((s) => s.doc.frames.find((f) => f.id === frameId)?.layout === 'free');
  const grid = useStore((s) => s.doc.frames.find((f) => f.id === frameId)?.freeGrid);
  const [guides, setGuides] = useState<Guide[]>([]);
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<GuidesDetail>).detail;
      if (d.frameId === frameId) setGuides(d.guides);
    };
    window.addEventListener(GUIDES_EVENT, on);
    return () => window.removeEventListener(GUIDES_EVENT, on);
  }, [frameId]);

  // Measure after the frame has rendered its content (the frame's own effect runs after ours).
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      const idoc = getFrameElement(frameId)?.contentDocument;
      const rect = edit && idoc && selectedId ? nodeRect(idoc, selectedId) : null;
      place(selectRef.current, rect);
      // The name tag sits above the selection, or inside it when there is no room above.
      if (selectRef.current)
        selectRef.current.dataset.tag =
          rect && rect.top * useStore.getState().doc.view.zoom < 28 ? 'inside' : 'above';
      // A newly selected item that is off screen (added by a click, found in Layers, stepped to by
      // keyboard) slides into view; the zoom stays as it is.
      if (rect && selectedId && lastRevealed.current !== selectedId && !dragging)
        revealRect(frameId, rect);
      lastRevealed.current = selectedId;
      const showHover = edit && !dragging && hoverId && hoverId !== selectedId;
      place(hoverRef.current, showHover && idoc ? nodeRect(idoc, hoverId) : null);
    });
    return () => cancelAnimationFrame(raf);
  }, [frameId, selectedId, hoverId, edit, dragging, layoutKey]);

  // While an item is being moved or resized (see `startFreeGesture`) the selection box follows it.
  useEffect(() => {
    const follow = () => {
      const idoc = getFrameElement(frameId)?.contentDocument;
      place(selectRef.current, edit && idoc && selectedId ? nodeRect(idoc, selectedId) : null);
    };
    window.addEventListener(OVERLAY_REFRESH, follow);
    return () => window.removeEventListener(OVERLAY_REFRESH, follow);
  }, [frameId, selectedId, edit]);

  const onHandleDown = (e: React.PointerEvent, edge: 'e' | 'w') => {
    if (e.button !== 0 || !selectedId) return;
    e.stopPropagation();
    e.preventDefault();
    // Keep the pointer on the handle for the whole gesture, whatever it moves over (including a frame).
    e.currentTarget.setPointerCapture(e.pointerId);
    startFreeGesture(frameId, selectedId, edge, { x: e.clientX, y: e.clientY }, false);
  };

  const onChipDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    if (!selectedId || !movable) return;
    beginPendingDrag(e, { kind: 'move', nodeId: selectedId, label });
  };

  const parent = drop?.indicator.parent;
  return (
    <div className="overlay" aria-hidden="true">
      {free && grid && edit && (
        <div
          className="ov-grid"
          data-testid="free-grid"
          style={{ backgroundSize: `${grid}px ${grid}px` }}
        />
      )}
      {guides.map((g) => (
        <div
          key={`${g.axis}${g.pos}`}
          className={`ov-guide ov-guide--${g.axis}`}
          data-testid="alignment-guide"
          style={
            g.axis === 'x'
              ? { left: g.pos, top: g.from, height: g.to - g.from }
              : { top: g.pos, left: g.from, width: g.to - g.from }
          }
        />
      ))}
      <div ref={hoverRef} className="ov-hover" />
      <div ref={selectRef} className="ov-select">
        <div className="ov-chip">
          {movable && (
            <span
              className="ov-chip__grip"
              onPointerDown={onChipDown}
              title="Drag to move"
              data-testid="drag-handle"
            >
              ⠿
            </span>
          )}
          {label}
        </div>
        {free && (
          <>
            <div
              className="ov-handle ov-handle--w"
              data-testid="resize-handle-w"
              title="Drag to resize"
              onPointerDown={(e) => onHandleDown(e, 'w')}
            />
            <div
              className="ov-handle ov-handle--e"
              data-testid="resize-handle-e"
              title="Drag to resize"
              onPointerDown={(e) => onHandleDown(e, 'e')}
            />
          </>
        )}
      </div>
      {replacing && (
        <div
          className="ov-drop ov-drop--box ov-drop--replace"
          data-testid="replace-indicator"
          style={{ inset: 0 }}
        >
          <span>Replace this page’s content</span>
        </div>
      )}
      {drop && parent && (
        <div
          className="ov-drop-parent"
          style={{ left: parent.x, top: parent.y, width: parent.width, height: parent.height }}
        />
      )}
      {drop && (
        <div
          className={`ov-drop ov-drop--${drop.indicator.kind}`}
          data-testid="drop-indicator"
          style={{
            left: drop.indicator.rect.x,
            top: drop.indicator.rect.y,
            width: drop.indicator.rect.width,
            height: drop.indicator.rect.height,
          }}
        >
          {drop.indicator.kind === 'box' && <span>Drop here</span>}
        </div>
      )}
    </div>
  );
}
