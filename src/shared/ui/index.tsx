import {
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';
import { CircleAlert, Info, LoaderCircle, X } from 'lucide-react';
import styles from './UI.module.css';

export function Button({
  variant = 'primary',
  className = '',
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' }) {
  return (
    <button type={type} className={`${styles.button} ${styles[variant]} ${className}`} {...props} />
  );
}
export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className={styles.card}>
      {title && <h2 className={styles.cardTitle}>{title}</h2>}
      {children}
    </section>
  );
}
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className={styles.pageHeader}>
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions}
    </div>
  );
}
export function Alert({
  title,
  variant = 'info',
  children,
}: {
  title?: string;
  variant?: 'info' | 'danger';
  children: ReactNode;
}) {
  const Icon = variant === 'danger' ? CircleAlert : Info;
  return (
    <div
      role={variant === 'danger' ? 'alert' : 'note'}
      className={`${styles.alert} ${variant === 'danger' ? styles.alertDanger : ''}`}
    >
      <Icon className="icon" aria-hidden="true" />
      <div>
        {title && <strong>{title}</strong>}
        <div>{children}</div>
      </div>
    </div>
  );
}
export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div className={styles.empty}>
      <h3>{title}</h3>
      {description && <p>{description}</p>}
    </div>
  );
}
export function ErrorState({
  title = 'Não foi possível concluir',
  description,
  action,
}: {
  title?: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div role="alert" className={`${styles.card} ${styles.error}`}>
      <h3>
        <CircleAlert className="icon" aria-hidden="true" /> {title}
      </h3>
      <p>{description}</p>
      {action}
    </div>
  );
}
export function LoadingState({ label }: { label: string }) {
  return (
    <div role="status" className={styles.loading}>
      <LoaderCircle className={`icon ${styles.spin}`} aria-hidden="true" />
      {label}
    </div>
  );
}
export function Input({
  label,
  error,
  id,
  className = '',
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }) {
  const generated = useId();
  const fieldId = id ?? generated;
  return (
    <div className={styles.field}>
      <label htmlFor={fieldId}>{label}</label>
      <input
        {...props}
        id={fieldId}
        className={`${styles.input} ${className}`}
        aria-invalid={error ? true : props['aria-invalid']}
        aria-describedby={error ? `${fieldId}-error` : props['aria-describedby']}
      />
      {error && (
        <p id={`${fieldId}-error`} role="alert" className={styles.fieldError}>
          {error}
        </p>
      )}
    </div>
  );
}
export function Select({
  label,
  options,
  placeholder,
  id,
  ...props
}: Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'> & {
  label: string;
  options: { value: string; label: string }[];
  placeholder?: string;
}) {
  const generated = useId();
  const fieldId = id ?? generated;
  return (
    <div className={styles.field}>
      <label htmlFor={fieldId}>{label}</label>
      <select {...props} id={fieldId} className={`${styles.input} ${styles.select}`}>
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function Dialog({
  open,
  title,
  onClose,
  children,
  footer,
  dismissible = true,
  size = 'regular',
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  dismissible?: boolean;
  size?: 'regular' | 'wide';
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current!;
    if (!open) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    dialog.showModal();
    const viewport = window.visualViewport;
    const fitViewport = () => {
      if (!viewport) return;
      dialog.style.setProperty('--dialog-viewport-height', `${viewport.height}px`);
      dialog.style.setProperty('--dialog-viewport-top', `${viewport.offsetTop}px`);
    };
    fitViewport();
    viewport?.addEventListener('resize', fitViewport);
    viewport?.addEventListener('scroll', fitViewport);
    return () => {
      viewport?.removeEventListener('resize', fitViewport);
      viewport?.removeEventListener('scroll', fitViewport);
      dialog.close();
      previousFocus?.focus();
    };
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={`${styles.dialog} ${size === 'wide' ? styles.dialogWide : ''}`}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return;
        const controls = Array.from(
          event.currentTarget.querySelectorAll<HTMLElement>(
            'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]',
          ),
        ).filter((element) => element.getClientRects().length > 0);
        const first = controls[0],
          last = controls.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }}
      onCancel={(event) => {
        event.preventDefault();
        if (dismissible) onClose();
      }}
    >
      <div className={styles.dialogHeader}>
        <h2 id={titleId}>{title}</h2>
        <Button
          variant="secondary"
          aria-label="Fechar diálogo"
          disabled={!dismissible}
          onClick={onClose}
        >
          <X className="icon" aria-hidden="true" />
        </Button>
      </div>
      <div className={styles.dialogBody}>{children}</div>
      {footer && <div className={styles.dialogFooter}>{footer}</div>}
    </dialog>
  );
}
