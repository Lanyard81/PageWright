import { useState } from 'react';
import { KITS } from '../kits';
import { copyPageSpecInstructions } from '../export/pageSpec';
import { useStore } from '../store/store';
import { Modal } from './Modal';

/**
 * A step-by-step guide for turning a screenshot into an editable page with an AI assistant: copy the
 * instructions for a kit, paste them into a chat with the screenshot, then import the answer.
 */
export function AiInstructionsDialog() {
  const open = useStore((s) => s.dialog === 'aiInstructions');
  if (!open) return null;
  return <Inner />;
}

function Inner() {
  const [copied, setCopied] = useState<string | null>(null);
  const close = () => useStore.getState().setDialog(null);
  return (
    <Modal title="Turn a screenshot into a page" width={560} onClose={close}>
      <p className="modal__text">
        PageWright doesn’t look at pictures itself. An AI assistant does that step, and PageWright
        turns its answer into a page you can edit.
      </p>
      <ol className="guide">
        <li>
          <strong>Copy the instructions</strong> for the kit you want the page built in.
          <div className="prop-actions">
            {KITS.map((k) => (
              <button
                key={k.id}
                className="btn btn--primary"
                onClick={() => {
                  void copyPageSpecInstructions(k.id);
                  setCopied(k.id);
                }}
              >
                {copied === k.id ? `Copied for ${k.shortLabel}` : `Copy for ${k.name}`}
              </button>
            ))}
          </div>
        </li>
        <li>
          <strong>Open an AI chat</strong> (Claude, for example), paste the instructions, and attach
          your screenshot. Send it.
        </li>
        <li>
          <strong>Copy the whole answer</strong> the assistant gives back. It looks like a block of
          text starting with <code>{'{'}</code>.
        </li>
        <li>
          <strong>Bring it in.</strong> It is added as a new page beside your others, and Undo
          removes it.
          <div className="prop-actions">
            <button
              className="btn btn--primary"
              onClick={() => useStore.getState().setDialog('importSpec')}
            >
              Import the answer…
            </button>
          </div>
        </li>
      </ol>
      <p className="modal__note">
        Check the result: pictures become placeholders, and anything with no match in the kit is
        marked so you can see it. Tip: to trace over the screenshot instead, paste it onto an empty
        page as a reference image.
      </p>
    </Modal>
  );
}
