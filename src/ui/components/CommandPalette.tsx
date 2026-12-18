import type { JSX } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { I18nDict } from '../../core/i18n';

export interface CommandItem {
  id: string;
  label: string;
  hint?: string;
  group: string;
  run: () => void | Promise<void>;
}

interface CommandPaletteProps {
  open: boolean;
  dict: I18nDict;
  commands: CommandItem[];
  onClose: () => void;
}

export function CommandPalette({ open, dict, commands, onClose }: CommandPaletteProps): JSX.Element | null {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.group.toLowerCase().includes(q) ||
        (c.hint ?? '').toLowerCase().includes(q),
    );
  }, [commands, query]);

  if (!open) return null;

  const exec = (cmd: CommandItem) => {
    onClose();
    cmd.run();
  };

  return (
    <div class="copi-cmd-overlay" onClick={onClose}>
      <div class="copi-cmd-dialog" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={dict.commandPalette}>
        <input
          ref={inputRef}
          class="copi-cmd-input"
          placeholder={dict.commandPlaceholder}
          value={query}
          onInput={(e) => {
            setQuery((e.target as HTMLInputElement).value);
            setActiveIdx(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              onClose();
            } else if (e.key === 'ArrowDown' && filtered.length > 0) {
              e.preventDefault();
              setActiveIdx((i) => (i + 1) % filtered.length);
            } else if (e.key === 'ArrowUp' && filtered.length > 0) {
              e.preventDefault();
              setActiveIdx((i) => (i - 1 + filtered.length) % filtered.length);
            } else if (e.key === 'Enter' && filtered[activeIdx]) {
              e.preventDefault();
              exec(filtered[activeIdx]);
            }
          }}
        />
        <div class="copi-cmd-list">
          {filtered.length === 0 ? (
            <div class="copi-empty">{dict.noMatches}</div>
          ) : (
            filtered.map((cmd, idx) => (
              <button
                key={cmd.id}
                type="button"
                class={`copi-cmd-item ${idx === activeIdx ? 'active' : ''}`}
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => exec(cmd)}
              >
                <span class="copi-badge muted">{cmd.group}</span>
                <span>{cmd.label}</span>
                {cmd.hint && <span class="copi-cmd-hint">{cmd.hint}</span>}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
