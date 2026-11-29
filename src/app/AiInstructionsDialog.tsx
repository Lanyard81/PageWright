import { KITS } from '../kits';
import { copyPageSpecInstructions } from '../export/pageSpec';
import { useStore } from '../store/store';
import { Modal } from './Modal';

/** Pick the kit, then copy the instructions that teach an AI assistant to describe a screenshot as a page. */
export function AiInstructionsDialog() {
  const open = useStore((s) => s.dialog === 'aiInstructions');
  if (!open) return null;
  const close = () => useStore.getState().setDialog(null);
  return (
    <Modal title="Copy AI instructions" width={460} onClose={close}>
      <p className="modal__text">
        Paste these into an AI chat with a screenshot. It answers with a page description you can
        import. Which style kit should the page use?
      </p>
      <div className="prop-actions">
        {KITS.map((k) => (
          <button
            key={k.id}
            className="btn btn--primary"
            onClick={() => {
              void copyPageSpecInstructions(k.id);
              close();
            }}
          >
            {k.name}
          </button>
        ))}
      </div>
    </Modal>
  );
}
