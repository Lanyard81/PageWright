import { useState, useSyncExternalStore } from 'react';
import { useStore } from '../store/store';
import { DEVICES } from '../store/types';
import { copySelectionHtml } from '../export/copy';
import { KITS, getKit } from '../kits';
import { FRAME_SIZES } from '../lib/frameSizes';
import { pickMockupFile, saveToFile, startNewMockup } from '../persistence/file';
import { DocName } from './DocName';
import { applyLook, applyTheme, readLook, readTheme, type Look, type Theme } from './theme';
import { Menu } from './Menu';
import { Overflow, type OverflowItem } from './Overflow';
import { Icon } from './Icon';

const NARROW = '(max-width: 899px)';
const subscribeNarrow = (cb: () => void) => {
  const mq = window.matchMedia(NARROW);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};

export function Toolbar() {
  // On a narrow window the panels are drawers, so their buttons matter most; otherwise they're a nicety.
  const narrow = useSyncExternalStore(subscribeNarrow, () => window.matchMedia(NARROW).matches);
  const mode = useStore((s) => s.mode);
  const setMode = useStore((s) => s.setMode);
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);
  const hasSelection = useStore((s) => s.selectedNodeId !== null);
  const newFrameKit = useStore((s) => s.newFrameKitId);
  const newFrameLayout = useStore((s) => s.newFrameLayout);
  const handTool = useStore((s) => s.handTool);
  const commentTool = useStore((s) => s.commentTool);
  const panels = useStore((s) => s.panels);
  // While the mockup is one empty page, "Choose a template" is the main step, so Add page is quieter.
  const soleEmpty = useStore(
    (s) => s.doc.frames.length === 1 && s.doc.frames[0]!.root.length === 0,
  );
  const s = useStore;

  const items: OverflowItem[] = [
    {
      key: 'add',
      priority: narrow ? 13 : 11,
      label: 'Add page',
      node: (
        <Menu
          icon={<Icon name="plus" />}
          plain={soleEmpty}
          label="Add page"
          header={
            <>
              <span className="menu__label-text" aria-hidden="true">
                Layout
              </span>
              <div
                className="segmented segmented--block"
                role="group"
                aria-label="Layout for the new page"
              >
                {(['flow', 'free'] as const).map((l) => (
                  <button
                    key={l}
                    className={l === newFrameLayout ? 'is-active' : ''}
                    aria-pressed={l === newFrameLayout}
                    title={
                      l === 'flow'
                        ? 'Stacked: sections, grids and columns, like a real web page'
                        : 'Free: drag components anywhere, with no grid'
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      s.getState().setNewFrameLayout(l);
                    }}
                  >
                    {l === 'flow' ? 'Stacked' : 'Free'}
                  </button>
                ))}
              </div>
              {KITS.length > 1 ? (
                <>
                  <span className="menu__label-text" aria-hidden="true">
                    Style kit
                  </span>
                  <div
                    className="segmented segmented--block"
                    role="group"
                    aria-label="Style kit for the new page"
                  >
                    {KITS.map((k) => (
                      <button
                        key={k.id}
                        className={k.id === newFrameKit ? 'is-active' : ''}
                        aria-pressed={k.id === newFrameKit}
                        title={k.name}
                        onClick={(e) => {
                          e.stopPropagation();
                          s.getState().setNewFrameKit(k.id);
                        }}
                      >
                        {k.shortLabel}
                      </button>
                    ))}
                  </div>
                </>
              ) : null}
            </>
          }
          items={[
            ...getKit(newFrameKit).devices.map((d) => ({
              label: DEVICES[d].label,
              hint: d === 'custom' ? 'any width' : `${DEVICES[d].width}px`,
              onSelect: () => s.getState().addFrame(d, newFrameKit, newFrameLayout),
            })),
            ...FRAME_SIZES.map((z, i) => ({
              label: z.label,
              hint: z.hint,
              separatorBefore: i === 0,
              onSelect: () => s.getState().addFrame('custom', newFrameKit, newFrameLayout, z),
            })),
          ]}
        />
      ),
    },
    {
      key: 'undo',
      priority: 6,
      label: 'Undo',
      node: (
        <button
          className="btn"
          disabled={!canUndo}
          onClick={() => s.getState().undo()}
          title="Undo (Ctrl/⌘ Z)"
        >
          Undo
        </button>
      ),
    },
    {
      key: 'redo',
      priority: 5,
      label: 'Redo',
      node: (
        <button
          className="btn"
          disabled={!canRedo}
          onClick={() => s.getState().redo()}
          title="Redo (Ctrl/⌘ Shift Z)"
        >
          Redo
        </button>
      ),
    },
    {
      key: 'comment',
      priority: 4,
      label: 'Comment',
      node: (
        <button
          className={`btn${commentTool ? ' btn--primary' : ''}`}
          aria-pressed={commentTool}
          title="Comment: click a spot on a page to pin a note (Esc cancels)"
          onClick={() => {
            s.getState().setCommentTool(!commentTool);
            if (!commentTool) s.getState().setMode('edit');
          }}
        >
          Comment
        </button>
      ),
    },
    {
      key: 'mode',
      priority: 10,
      label: 'Edit / Preview',
      node: (
        <div className="segmented" role="group" aria-label="Mode">
          <button
            className={mode === 'edit' ? 'is-active' : ''}
            aria-pressed={mode === 'edit'}
            onClick={() => setMode('edit')}
            title="Edit: click to select and change things on the page"
          >
            Edit
          </button>
          <button
            className={mode === 'preview' ? 'is-active' : ''}
            aria-pressed={mode === 'preview'}
            onClick={() => setMode('preview')}
            title="Preview: try tabs, menus and accordions on the canvas, still in the editor (Esc to edit). Present is full screen and follows links between pages."
          >
            Preview
          </button>
        </div>
      ),
    },
    {
      key: 'hand',
      priority: 3,
      label: 'Hand',
      node: (
        <button
          className={`btn${handTool ? ' btn--primary' : ''}`}
          aria-label="Pan (hand tool)"
          aria-pressed={handTool}
          title="Hand tool (H): drag to pan the canvas"
          onClick={() => s.getState().setHandTool(!handTool)}
        >
          Pan
        </button>
      ),
    },
    {
      key: 'play',
      priority: 9,
      label: 'Present',
      node: (
        <button
          className="btn"
          title="Present: full screen from the start page, following links between pages. Preview stays in the editor."
          disabled={!s.getState().doc.frames.length}
          onClick={() => s.getState().playPrototype()}
        >
          <Icon name="play" size={12} /> Present
        </button>
      ),
    },
    {
      key: 'share',
      priority: 9,
      label: 'Share and export',
      node: (
        <button
          className="btn"
          aria-label="Share and export"
          title="Export an image, PDF or web page, or make a shareable viewer file"
          onClick={() => s.getState().setDialog('export')}
        >
          Share
        </button>
      ),
    },
    {
      key: 'panels',
      priority: narrow ? 12 : 2,
      label: 'Panels',
      node: (
        <div className="segmented" role="group" aria-label="Side panels">
          {(['left', 'right'] as const).map((side) => (
            <button
              key={side}
              className={`panel-toggle${panels[side] ? ' is-active' : ''}`}
              aria-pressed={panels[side]}
              aria-label={side === 'left' ? 'Library panel' : 'Properties panel'}
              title={`${panels[side] ? 'Hide' : 'Show'} the ${side === 'left' ? 'library' : 'properties'} panel (Alt ${side === 'left' ? '1' : '2'})`}
              onClick={() => s.getState().togglePanel(side)}
            >
              <svg width="16" height="14" viewBox="0 0 16 14" aria-hidden="true">
                <rect
                  x="1"
                  y="1"
                  width="14"
                  height="12"
                  rx="2"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                />
                <rect
                  x={side === 'left' ? 1 : 10}
                  y="1"
                  width="5"
                  height="12"
                  rx="1"
                  fill="currentColor"
                  opacity={panels[side] ? 1 : 0.35}
                />
              </svg>
            </button>
          ))}
        </div>
      ),
    },
    {
      key: 'settings',
      priority: 7,
      label: 'Settings',
      node: (
        <Menu
          plain
          label="Settings"
          header={
            <>
              <div className="menu__setting">
                <span id="set-layout">New pages start as</span>
                <div className="segmented" role="group" aria-labelledby="set-layout">
                  {(['flow', 'free'] as const).map((l) => (
                    <button
                      key={l}
                      className={l === newFrameLayout ? 'is-active' : ''}
                      aria-pressed={l === newFrameLayout}
                      title={
                        l === 'flow'
                          ? 'Stacked: sections, grids and columns, like a real web page'
                          : 'Free: drag components anywhere, with no grid'
                      }
                      onClick={() => s.getState().setNewFrameLayout(l)}
                    >
                      {l === 'flow' ? 'Stacked' : 'Free'}
                    </button>
                  ))}
                </div>
              </div>
              <ThemeChoice />
              <LookChoice />
              <LinksChoice />
              <StructureChoice />
            </>
          }
          items={[]}
        />
      ),
    },
    {
      key: 'help',
      priority: 8,
      label: 'Help',
      node: (
        <Menu
          plain
          label="Help"
          items={[
            { label: 'Replay the tour', onSelect: () => s.getState().requestTour() },
            {
              label: 'Keyboard shortcuts',
              hint: '?',
              onSelect: () => s.getState().setHelpOpen(true),
            },
            { label: 'Try a sample', onSelect: () => s.getState().setDialog('samples') },
          ]}
        />
      ),
    },
  ];

  return (
    <header className="toolbar">
      <div className="toolbar__group">
        <h1 className="toolbar__title">PageWright</h1>
        <DocName />
        <button
          className="btn"
          title="Search everything (Ctrl/⌘ K)"
          onClick={() => s.getState().setPaletteOpen(true)}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <span className="toolbar__search-label">Search</span>
        </button>
        <Menu
          plain
          label="File"
          items={[
            { label: 'New mockup', onSelect: startNewMockup },
            { label: 'My mockups…', onSelect: () => s.getState().setDialog('mockups') },
            {
              label: 'Version history…',
              hint: 'save and restore',
              onSelect: () => s.getState().setDialog('history'),
            },
            {
              label: 'Try a sample…',
              separatorBefore: true,
              onSelect: () => s.getState().setDialog('samples'),
            },
            { label: 'Open file…', separatorBefore: true, onSelect: pickMockupFile },
            { label: 'Save to file', hint: '.mockup.json', onSelect: saveToFile },
            {
              label: 'Import a page description…',
              hint: '.page.json',
              separatorBefore: true,
              onSelect: () => s.getState().setDialog('importSpec'),
            },
            {
              label: 'Copy AI instructions…',
              hint: 'to describe a screenshot as a page',
              onSelect: () => s.getState().setDialog('aiInstructions'),
            },
            {
              label: 'Export…',
              hint: 'PNG, PDF, HTML',
              separatorBefore: true,
              onSelect: () => s.getState().setDialog('export'),
            },
            {
              label: 'Copy HTML of selection',
              disabled: !hasSelection,
              onSelect: () => void copySelectionHtml(),
            },
          ]}
        />
      </div>

      <Overflow className="toolbar__overflow" items={items} />
    </header>
  );
}

/** Dark (the default) or light editor theme. Only the editor changes; mockups are drawn by their kit. */
function ThemeChoice() {
  const [theme, setTheme] = useState<Theme>(readTheme);
  return (
    <div className="menu__setting">
      <span id="set-theme">Editor theme</span>
      <div className="segmented" role="group" aria-labelledby="set-theme">
        {(['dark', 'light'] as const).map((t) => (
          <button
            key={t}
            className={t === theme ? 'is-active' : ''}
            aria-pressed={t === theme}
            onClick={() => {
              applyTheme(t);
              setTheme(t);
            }}
          >
            {t === 'dark' ? 'Dark' : 'Light'}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Glass (the default) or flat. Both work in dark and light. */
function LookChoice() {
  const [look, setLook] = useState<Look>(readLook);
  return (
    <div className="menu__setting">
      <span id="set-look">Editor look</span>
      <div className="segmented" role="group" aria-labelledby="set-look">
        {(['glass', 'flat'] as const).map((l) => (
          <button
            key={l}
            className={l === look ? 'is-active' : ''}
            aria-pressed={l === look}
            title={
              l === 'glass'
                ? 'Frosted panels over a soft coloured backdrop'
                : 'Plain, calm surfaces with thin lines and no blur'
            }
            onClick={() => {
              applyLook(l);
              setLook(l);
            }}
          >
            {l === 'glass' ? 'Glass' : 'Flat'}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Show or hide the "→ Page" tags on items that link to another page. */
function LinksChoice() {
  const on = useStore((s) => s.showLinks);
  return (
    <div className="menu__setting">
      <label className="menu__check">
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => useStore.getState().setShowLinks(e.target.checked)}
        />
        <span>Show prototype links</span>
      </label>
    </div>
  );
}

/** Advanced: show containers and grids when stepping through a page's structure. */
function StructureChoice() {
  const on = useStore((s) => s.showStructure);
  return (
    <div className="menu__setting">
      <label className="menu__check">
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => useStore.getState().setShowStructure(e.target.checked)}
        />
        <span>Show layout details (containers, grids and columns)</span>
      </label>
    </div>
  );
}
