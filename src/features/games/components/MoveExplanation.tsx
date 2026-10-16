import { useEffect, useId, useRef, useState } from 'react';
import { MessageSquareText } from 'lucide-react';
import { aiLabel } from '@/features/ai-player';
import type { RemotePly } from '../model/remoteGame';
import styles from './MoveExplanation.module.css';

export function MoveExplanation({
  move,
  index,
  latest,
}: {
  move: RemotePly;
  index: number;
  latest: boolean;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const tooltip = useRef<HTMLDivElement>(null);
  const dismissed = useRef(false);
  const opened = useRef(false);
  const [visible, setVisible] = useState(false);
  const hide = () => {
    tooltip.current?.hidePopover();
    opened.current = false;
    setVisible(false);
  };
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && opened.current) {
        dismissed.current = true;
        hide();
      }
    };
    const scroll = (event: Event) => {
      if (!tooltip.current?.contains(event.target as Node)) hide();
    };
    document.addEventListener('keydown', close);
    window.addEventListener('resize', hide);
    window.addEventListener('scroll', scroll, true);
    return () => {
      document.removeEventListener('keydown', close);
      window.removeEventListener('resize', hide);
      window.removeEventListener('scroll', scroll, true);
    };
  }, []);
  const show = () => {
    const popup = tooltip.current;
    const button = trigger.current;
    if (!popup || !button || dismissed.current) return;
    popup.showPopover();
    opened.current = true;
    setVisible(true);
    const rect = button.getBoundingClientRect();
    const width = popup.offsetWidth;
    const height = popup.offsetHeight;
    const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
    const top =
      rect.bottom + height + 8 <= window.innerHeight ? rect.bottom : Math.max(8, rect.top - height);
    popup.style.left = `${left}px`;
    popup.style.top = `${top}px`;
  };
  return (
    <span
      className={styles.cell}
      onMouseLeave={(event) => {
        if (
          !(event.relatedTarget instanceof Node) ||
          !tooltip.current?.contains(event.relatedTarget)
        )
          hide();
      }}
    >
      <button
        ref={trigger}
        type="button"
        className={`${styles.move} ${latest ? styles.latest : ''}`}
        data-ply={index}
        aria-label={`${index + 1}: ${move.san}, IA — justificativa`}
        aria-describedby={id}
        onMouseEnter={() => {
          dismissed.current = false;
          show();
        }}
        onFocus={() => {
          dismissed.current = false;
          show();
        }}
        onBlur={hide}
        onClick={() => {
          dismissed.current = false;
          show();
        }}
      >
        {move.san}
        <MessageSquareText className="icon icon-sm" aria-hidden="true" />
      </button>
      <div
        ref={tooltip}
        id={id}
        popover="auto"
        role="tooltip"
        aria-hidden={!visible}
        onToggle={(event) => {
          if (event.newState === 'closed') {
            opened.current = false;
            setVisible(false);
          }
        }}
        className={styles.tooltip}
        onMouseLeave={hide}
      >
        <strong>IA · {move.san}</strong>
        <p>{move.explanation}</p>
        {move.model && move.thinking && (
          <small>{aiLabel({ model: move.model, thinking: move.thinking })}</small>
        )}
      </div>
    </span>
  );
}
