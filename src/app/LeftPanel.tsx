import { useStore } from '../store/store';
import { Comments } from './Comments';
import { Layers } from './Layers';
import { Icon } from './Icon';
import { Library } from './Library';
import { Templates } from './Templates';

const TABS = [
  ['library', 'Library'],
  ['templates', 'Templates'],
  ['layers', 'Layers'],
  ['comments', 'Comments'],
] as const;

/** Left side: the component library, with the layers tree in a tab beside it. */
export function LeftPanel() {
  const tab = useStore((s) => s.leftTab);
  const setTab = useStore((s) => s.setLeftTab);
  return (
    <aside
      className="left"
      id="left-panel"
      tabIndex={-1}
      aria-label="Library, templates, layers and comments"
    >
      <div
        className="tabs"
        role="tablist"
        aria-label="Left panel"
        onKeyDown={(e) => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
          const tabs = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]'));
          const i = tabs.indexOf(document.activeElement as HTMLElement);
          if (i < 0) return;
          e.preventDefault();
          const next =
            e.key === 'Home'
              ? 0
              : e.key === 'End'
                ? tabs.length - 1
                : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
          const target = tabs[next]!;
          target.focus();
          setTab(target.id.replace('tab-', '') as (typeof TABS)[number][0]);
        }}
      >
        {TABS.map(([t, label]) => (
          <button
            key={t}
            role="tab"
            id={`tab-${t}`}
            aria-selected={tab === t}
            aria-controls={`panel-${t}`}
            aria-label={label}
            title={label}
            tabIndex={tab === t ? 0 : -1}
            className={`tabs__tab${tab === t ? ' is-active' : ''}`}
            onClick={() => setTab(t)}
          >
            <Icon name={t} size={16} />
            <span className="tabs__label">{label}</span>
          </button>
        ))}
      </div>
      {/* Both stay mounted so the library keeps its scroll position, search and thumbnails. */}
      <div
        id="panel-library"
        role="tabpanel"
        aria-labelledby="tab-library"
        hidden={tab !== 'library'}
        className="left__body"
      >
        <Library />
      </div>
      <div
        id="panel-templates"
        role="tabpanel"
        aria-labelledby="tab-templates"
        hidden={tab !== 'templates'}
        className="left__body"
      >
        <Templates />
      </div>
      <div
        id="panel-layers"
        role="tabpanel"
        aria-labelledby="tab-layers"
        hidden={tab !== 'layers'}
        className="left__body left__body--layers"
      >
        <Layers />
      </div>
      <div
        id="panel-comments"
        role="tabpanel"
        aria-labelledby="tab-comments"
        hidden={tab !== 'comments'}
        className="left__body"
      >
        <Comments />
      </div>
    </aside>
  );
}
