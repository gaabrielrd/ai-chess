export const TIME_CONTROLS = [
  { value: 'none', label: 'Sem controle de tempo', initialMs: 0, incrementMs: 0 },
  { value: '1+0', label: 'Bullet · 1+0', initialMs: 60000, incrementMs: 0 },
  { value: '2+1', label: 'Bullet · 2+1', initialMs: 120000, incrementMs: 1000 },
  { value: '3+0', label: 'Blitz · 3+0', initialMs: 180000, incrementMs: 0 },
  { value: '3+2', label: 'Blitz · 3+2', initialMs: 180000, incrementMs: 2000 },
  { value: '5+0', label: 'Blitz · 5+0', initialMs: 300000, incrementMs: 0 },
  { value: '5+3', label: 'Blitz · 5+3', initialMs: 300000, incrementMs: 3000 },
  { value: '10+0', label: 'Rapid · 10+0', initialMs: 600000, incrementMs: 0 },
  { value: '10+5', label: 'Rapid · 10+5', initialMs: 600000, incrementMs: 5000 },
  { value: '15+10', label: 'Rapid · 15+10', initialMs: 900000, incrementMs: 10000 },
  { value: '30+0', label: 'Clássico · 30+0', initialMs: 1800000, incrementMs: 0 },
  { value: '30+20', label: 'Clássico · 30+20', initialMs: 1800000, incrementMs: 20000 },
  { value: '60+0', label: 'Clássico · 60+0', initialMs: 3600000, incrementMs: 0 },
];

export function createClock(preset = 'none', now = Date.now()) {
  const control = TIME_CONTROLS.find((entry) => entry.value === preset);
  if (!control) throw new Error('Controle de tempo inválido.');
  return preset === 'none'
    ? null
    : {
        preset,
        remaining: { w: control.initialMs, b: control.initialMs },
        active: 'w',
        startedAt: now,
      };
}
export function remainingTime(clock, color, now) {
  return Math.max(
    0,
    clock.remaining[color] - (clock.active === color ? Math.max(0, now - clock.startedAt) : 0),
  );
}
export function clockDeadline(clock) {
  return clock.active ? clock.startedAt + clock.remaining[clock.active] : null;
}
export function transitionClock(clock, moved, ended, now) {
  if (!clock?.active || (!moved && !ended)) return clock ?? null;
  const color = clock.active;
  const increment = TIME_CONTROLS.find((entry) => entry.value === clock.preset).incrementMs;
  return {
    ...clock,
    remaining: {
      ...clock.remaining,
      [color]: remainingTime(clock, color, now) + (moved ? increment : 0),
    },
    active: ended ? null : color === 'w' ? 'b' : 'w',
    startedAt: Math.max(now, clock.startedAt),
  };
}
export function expireClock(game, now) {
  const clock = game.clock;
  if (game.outcome || !clock?.active || remainingTime(clock, clock.active, now) > 0) return game;
  return {
    ...game,
    clock: {
      ...clock,
      remaining: { ...clock.remaining, [clock.active]: 0 },
      active: null,
      startedAt: clockDeadline(clock),
    },
    outcome: { winner: clock.active === 'w' ? 'b' : 'w', reason: 'Tempo esgotado' },
    drawOffer: null,
    message: 'Partida encerrada por tempo esgotado.',
  };
}
