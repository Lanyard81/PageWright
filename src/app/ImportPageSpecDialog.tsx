import { useRef, useState } from 'react';
import { useStore } from '../store/store';
import { Modal } from './Modal';

/** Paste page spec JSON, or choose a `.page.json` file, and import it as new frames. */
export function ImportPageSpecDialog() {
  const open = useStore((s) => s.dialog === 'importSpec');
  if (!open) return null;
  return <Inner />;
}

function Inner() {
  const [text, setText] = useState('');
  const error = useStore((s) => s.importError);
  const file = useRef<HTMLInputElement>(null);
  const close = () => {
    useStore.setState({ importError: null });
    useStore.getState().setDialog(null);
  };
  const run = () => {
    if (useStore.getState().importPageSpecText(text)) close();
  };
  return (
    <Modal
      title="Import a page description"
      width={560}
      onClose={close}
      footer={
        <>
          <button className="btn" onClick={() => file.current?.click()}>
            Choose a file…
          </button>
          <button className="btn" onClick={close}>
            Cancel
          </button>
          <button className="btn btn--primary" disabled={!text.trim()} onClick={run}>
            Import
          </button>
        </>
      }
    >
      <p className="modal__text">
        Paste a page description (from an AI assistant such as Claude, or from “Copy as page
        description” on a page). Each page it describes is added as a new page beside the others,
        and Undo removes them.
      </p>
      <textarea
        className="import-spec__text"
        aria-label="Page description (JSON)"
        rows={10}
        spellCheck={false}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          useStore.setState({ importError: null });
        }}
        onKeyDown={(e) => e.stopPropagation()}
        placeholder='{ "format": "mockup-page-spec", "version": 1, "kit": "nsw", "page": [ … ] }'
      />
      {error && (
        <p className="import-spec__error" role="alert">
          {error}
        </p>
      )}
      <p className="modal__text">
        Don’t have one yet? A step-by-step guide shows how to get one from a screenshot:
      </p>
      <div className="prop-actions">
        <button className="btn" onClick={() => useStore.getState().setDialog('aiInstructions')}>
          How to make one from a screenshot…
        </button>
      </div>
      <input
        ref={file}
        type="file"
        accept=".json,application/json"
        hidden
        aria-label="Page description file"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          void f.text().then((t) => {
            if (useStore.getState().importPageSpecText(t)) close();
          });
        }}
      />
    </Modal>
  );
}
