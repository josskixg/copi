import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { sharedWatcher } from '../../core/watcher';
import { CloseIcon } from '../icons';

export const DISMISSED_NOTICES_KEY = '__copi_dismissed_notices_v1__';
const RESET_EVENT = 'copi:notices-reset';

export function readDismissedNotices(): string[] {
  try {
    const raw = window.localStorage.getItem(DISMISSED_NOTICES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function dismissNotice(id: string): void {
  const cur = new Set(readDismissedNotices());
  cur.add(id);
  sharedWatcher.withInternalMutation(() => {
    try {
      window.localStorage.setItem(DISMISSED_NOTICES_KEY, JSON.stringify(Array.from(cur)));
    } catch {
      // ignore restricted storage
    }
  });
}

export function resetDismissedNotices(): void {
  sharedWatcher.withInternalMutation(() => {
    try {
      window.localStorage.removeItem(DISMISSED_NOTICES_KEY);
    } catch {
      // ignore restricted storage
    }
  });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(RESET_EVENT));
  }
}

export interface NoticeBannerProps {
  id: string;
  children: ComponentChildren;
  onDismiss?: () => void;
}

export function NoticeBanner({ id, children, onDismiss }: NoticeBannerProps): JSX.Element | null {
  const [hidden, setHidden] = useState<boolean>(() => readDismissedNotices().includes(id));

  useEffect(() => {
    const onReset = () => setHidden(false);
    window.addEventListener(RESET_EVENT, onReset);
    return () => window.removeEventListener(RESET_EVENT, onReset);
  }, []);

  if (hidden) return null;

  return (
    <div class="copi-notice copi-notice-dismissible" role="note">
      <div class="copi-notice-body">{children}</div>
      <button
        type="button"
        class="copi-notice-close"
        title="Hide this notice (restore in Tools)"
        aria-label="Hide notice"
        onClick={() => {
          dismissNotice(id);
          setHidden(true);
          onDismiss?.();
        }}
      >
        <CloseIcon size={13} />
      </button>
    </div>
  );
}
