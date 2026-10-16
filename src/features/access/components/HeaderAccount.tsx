import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogIn, LogOut, X } from 'lucide-react';
import { Button } from '@/shared/ui';
import { useAccessSession } from '../model/session';
import styles from './HeaderAccount.module.css';

export function HeaderAccount() {
  const session = useAccessSession();
  const [open, setOpen] = useState(false),
    [failedPhoto, setFailedPhoto] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null),
    exit = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  if (!session) return null;
  const profile =
    session.access.profile ??
    (session.access.phase === 'approved'
      ? {
          ...session.access.member,
          name: session.access.member.email.split('@')[0] ?? 'Sua conta',
          photoURL: null,
        }
      : null);
  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };
  return (
    <div
      ref={root}
      className={styles.account}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      {profile ? (
        <>
          <button
            ref={trigger}
            type="button"
            className={styles.profile}
            aria-haspopup="menu"
            aria-expanded={open}
            aria-label={`Conta de ${profile.name}`}
            onClick={() => setOpen((value) => !value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && open) {
                event.preventDefault();
                close();
              }
              if (event.key === 'ArrowDown') {
                event.preventDefault();
                setOpen(true);
                requestAnimationFrame(() => exit.current?.focus());
              }
            }}
          >
            {profile.photoURL && failedPhoto !== profile.photoURL ? (
              <img
                className={styles.avatar}
                src={profile.photoURL}
                alt=""
                referrerPolicy="no-referrer"
                onError={() => setFailedPhoto(profile.photoURL)}
              />
            ) : (
              <span className={styles.avatar} aria-hidden="true">
                {profile.name
                  .split(' ')
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((part) => part[0])
                  .join('')
                  .toUpperCase()}
              </span>
            )}
            <span className={styles.name}>{profile.name}</span>
            <ChevronDown className="icon icon-sm" aria-hidden="true" />
          </button>
          {open && (
            <div
              role="menu"
              tabIndex={-1}
              aria-label="Sua conta"
              className={styles.menu}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.preventDefault();
                  close();
                } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
                  event.preventDefault();
                  exit.current?.focus();
                }
              }}
            >
              <div role="presentation" className={styles.identity}>
                <strong>{profile.name}</strong>
                <span>{profile.email}</span>
              </div>
              <button
                ref={exit}
                type="button"
                role="menuitem"
                className={styles.logout}
                disabled={session.busy}
                onClick={() => {
                  void session.logout().then(() => setOpen(false));
                }}
              >
                <LogOut className="icon icon-sm" aria-hidden="true" />
                {session.busy ? 'Saindo…' : 'Sair'}
              </button>
            </div>
          )}
        </>
      ) : (
        <Button
          variant="secondary"
          disabled={session.busy || session.access.phase === 'checking'}
          onClick={() => {
            void session.login();
          }}
        >
          <LogIn className="icon icon-sm" aria-hidden="true" />
          {session.busy ? 'Entrando…' : 'Entrar com Google'}
        </Button>
      )}
      {session.error && (
        <div role="alert" className={styles.error}>
          <p>{session.error}</p>
          <Button variant="secondary" aria-label="Fechar mensagem" onClick={session.clearError}>
            <X className="icon icon-sm" aria-hidden="true" />
          </Button>
        </div>
      )}
    </div>
  );
}
