import { useEffect, useRef } from "react";
export default function Dialog({ title, children, onClose, busy = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const previous = document.activeElement,
      element = ref.current;
    element.focus();
    return () => previous?.focus();
  }, []);
  function keyboard(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      if (!busy) onClose();
    }
    if (event.key === "Tab") {
      const nodes = ref.current.querySelectorAll(
        "button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled),[href]",
      );
      if (!nodes.length) {
        event.preventDefault();
        return;
      }
      const first = nodes[0],
        last = nodes[nodes.length - 1];
      if (
        event.shiftKey &&
        (document.activeElement === first ||
          document.activeElement === ref.current)
      ) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }
  return (
    <div className="overlay">
      <section
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={ref}
        onKeyDown={keyboard}
      >
        <div className="dialog-heading">
          <h2>{title}</h2>
          <button type="button" onClick={onClose} disabled={busy}>
            Close
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
