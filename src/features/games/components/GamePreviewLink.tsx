import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { BoardPreview, replay, type Color, type Position } from '@/features/chess';
import styles from './GamePreviewLink.module.css';

type Preview = Position & { human: Color };
type State = { phase: 'loading' } | { phase: 'ready'; game: Preview } | { phase: 'error' };
export function GamePreviewLink({
  to,
  className,
  children,
  loadPosition,
}: {
  to: string;
  className?: string;
  children: ReactNode;
  loadPosition: () => Preview | null | Promise<Preview | null>;
}) {
  const id = useId();
  const trigger = useRef<HTMLAnchorElement>(null);
  const tooltip = useRef<HTMLDivElement>(null);
  const opened = useRef(false);
  const generation = useRef(0);
  const [visible, setVisible] = useState(false);
  const [state, setState] = useState<State>({ phase: 'loading' });
  const hide = () => {
    generation.current++;
    opened.current = false;
    tooltip.current?.hidePopover();
    setVisible(false);
  };
  useEffect(() => {
    const requests = generation;
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hide();
    };
    const scroll = (event: Event) => {
      if (!(event.target instanceof Node) || !tooltip.current?.contains(event.target)) hide();
    };
    document.addEventListener('keydown', close);
    window.addEventListener('resize', hide);
    window.addEventListener('scroll', scroll, true);
    return () => {
      requests.current++;
      document.removeEventListener('keydown', close);
      window.removeEventListener('resize', hide);
      window.removeEventListener('scroll', scroll, true);
    };
  }, []);
  const show = async () => {
    const popup = tooltip.current,
      link = trigger.current;
    if (!popup || !link || opened.current) return;
    const current = ++generation.current;
    opened.current = true;
    setVisible(true);
    setState({ phase: 'loading' });
    popup.showPopover();
    const rect = link.getBoundingClientRect();
    const width = popup.offsetWidth,
      height = popup.offsetHeight;
    popup.style.left = `${Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8))}px`;
    popup.style.top = `${rect.bottom + height <= window.innerHeight - 8 ? rect.bottom : Math.max(8, rect.top - height)}px`;
    try {
      const game = await loadPosition();
      // Validate before rendering: corrupt or unsupported histories must not break the library.
      if (game) replay(game);
      if (generation.current === current)
        setState(game ? { phase: 'ready', game } : { phase: 'error' });
    } catch {
      if (generation.current === current) setState({ phase: 'error' });
    }
  };
  return (
    <>
      <Link
        ref={trigger}
        to={to}
        className={className}
        aria-describedby={visible ? id : undefined}
        onMouseEnter={() => {
          void show();
        }}
        onFocus={() => {
          void show();
        }}
        onBlur={hide}
        onMouseLeave={(event) => {
          if (
            !(event.relatedTarget instanceof Node) ||
            !tooltip.current?.contains(event.relatedTarget)
          )
            hide();
        }}
      >
        {children}
      </Link>
      <div
        ref={tooltip}
        id={id}
        popover="manual"
        role="tooltip"
        aria-hidden={!visible}
        className={styles.tooltip}
        onMouseLeave={(event) => {
          if (
            !(event.relatedTarget instanceof Node) ||
            !trigger.current?.contains(event.relatedTarget)
          )
            hide();
        }}
      >
        <strong>Prévia da partida</strong>
        {visible &&
          (state.phase === 'ready' ? (
            <BoardPreview position={state.game} human={state.game.human} />
          ) : (
            <p role="status">
              {state.phase === 'loading'
                ? 'Carregando tabuleiro…'
                : 'Prévia indisponível. Abra a partida para conferir.'}
            </p>
          ))}
      </div>
    </>
  );
}
