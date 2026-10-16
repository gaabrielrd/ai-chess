import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { Color, Square } from '../model/position';

interface Gesture {
  from: Square;
  pointer: number;
  x: number;
  y: number;
  started: boolean;
  board: HTMLElement;
  capture: HTMLElement;
}
interface DragPosition {
  from: Square;
  x: number;
  y: number;
  size: number;
}

// Pointer capture keeps release/cancel observable even outside the board.
export function usePieceDrag(
  positionKey: string,
  disabled: boolean,
  human: Color,
  onDrop: (from: Square, to: Square) => void,
) {
  const gesture = useRef<Gesture | null>(null);
  const suppressClick = useRef(false);
  const [drag, setDrag] = useState<DragPosition | null>(null);

  function cancel() {
    const current = gesture.current;
    gesture.current = null;
    if (current?.capture.hasPointerCapture(current.pointer))
      current.capture.releasePointerCapture(current.pointer);
    setDrag(null);
  }

  useEffect(() => {
    function onKey(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') cancel();
    }
    function onVisibility() {
      if (document.hidden) cancel();
    }
    window.addEventListener('blur', cancel);
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', cancel);
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVisibility);
      cancel();
    };
  }, [positionKey, disabled, human]);

  function start(event: PointerEvent<HTMLElement>, from: Square, allowed: boolean) {
    suppressClick.current = false;
    // Touch uses native taps and scrolling; only mouse/pen capture a drag.
    if (
      event.pointerType === 'touch' ||
      !allowed ||
      disabled ||
      event.button !== 0 ||
      !event.isPrimary
    )
      return;
    const board = event.currentTarget;
    const capture = board.querySelector<HTMLElement>(`[data-square="${from}"]`)!;
    gesture.current = {
      from,
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      started: false,
      board,
      capture,
    };
    capture.setPointerCapture(event.pointerId);
  }

  function move(event: PointerEvent<HTMLElement>) {
    const current = gesture.current;
    if (!current || current.pointer !== event.pointerId) return;
    if (!current.started && Math.hypot(event.clientX - current.x, event.clientY - current.y) < 5)
      return;
    current.started = true;
    suppressClick.current = true;
    const bounds = current.board.getBoundingClientRect();
    setDrag({ from: current.from, x: event.clientX, y: event.clientY, size: bounds.width / 8 });
  }

  function end(event: PointerEvent<HTMLElement>) {
    const current = gesture.current;
    if (!current || current.pointer !== event.pointerId) return;
    const bounds = current.board.getBoundingClientRect();
    const col = Math.floor((event.clientX - bounds.left) / (bounds.width / 8));
    const row = Math.floor((event.clientY - bounds.top) / (bounds.height / 8));
    cancel();
    if (!current.started || disabled || col < 0 || col > 7 || row < 0 || row > 7) return;
    const files = human === 'w' ? 'abcdefgh' : 'hgfedcba';
    const ranks = human === 'w' ? '87654321' : '12345678';
    const to = `${files[col]}${ranks[row]}` as Square;
    if (to !== current.from) onDrop(current.from, to);
  }

  function consumeClick() {
    const suppressed = suppressClick.current;
    suppressClick.current = false;
    return suppressed;
  }
  return { drag, start, move, end, cancel, consumeClick };
}
