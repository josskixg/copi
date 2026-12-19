import type { JSX } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { sharedConsoleHook } from '../../core/console-hook';
import type { I18nDict } from '../../core/i18n';
import { downloadTextFile } from '../../core/page-utils';
import type { ConsoleEntry, ConsoleLevel } from '../../types';
import { DotIcon, TrashIcon } from '../icons';
import { M3ActionMenu } from './M3Menu';

interface ConsoleTabProps {
  dict: I18nDict;
  entries: ConsoleEntry[];
  canHookPage: boolean;
  onCopy?: (text: string, label?: string) => void;
  onNotify?: (msg: string) => void;
}

type LevelFilter = 'all' | ConsoleLevel;

export function ConsoleTab({ dict, entries, canHookPage, onCopy, onNotify }: ConsoleTabProps): JSX.Element {
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (levelFilter !== 'all' && e.level !== levelFilter) return false;
      if (!q) return true;
      return e.text.toLowerCase().includes(q) || e.level.includes(q);
    });
  }, [entries, levelFilter, query]);

  const run = () => {
    const cmd = input.trim();
    if (!cmd) return;
    setHistory((prev) => [cmd, ...prev].slice(0, 50));
    setHistIdx(-1);
    setInput('');
    sharedConsoleHook.evalExpression(cmd);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div class="copi-toolbar">
        <div class="copi-toolbar-row">
          <button
            type="button"
            class={`copi-btn sm ${sharedConsoleHook.isInstalled() ? 'primary' : ''}`}
            onClick={() => {
              if (sharedConsoleHook.isInstalled()) sharedConsoleHook.uninstall();
              else sharedConsoleHook.install();
            }}
          >
            {sharedConsoleHook.isInstalled() ? <><DotIcon /> Hook Active</> : 'Enable Capture'}
          </button>
          <input
            class="copi-input copi-search"
            type="text"
            placeholder="Filter logs..."
            style={{ height: '30px', padding: '4px 12px' }}
            value={query}
            onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
          />
          <M3ActionMenu
            label="Export"
            ariaLabel="Console export menu"
            disabled={filtered.length === 0}
            items={[
              { id: 'copy', label: 'Copy log text', onSelect: () => onCopy?.(sharedConsoleHook.exportText(filtered), `Copied ${filtered.length} log line(s)`) },
              {
                id: 'download',
                label: 'Download log file',
                hint: '.log',
                onSelect: () => {
                  downloadTextFile(`copi-console-${Date.now()}.log`, sharedConsoleHook.exportText(filtered));
                  onNotify?.(`Exported ${filtered.length} log line(s).`);
                },
              },
            ]}
          />
          <button type="button" class="copi-btn danger sm" disabled={entries.length === 0} onClick={() => sharedConsoleHook.clear()}>
            <TrashIcon size={13} /> {dict.clear} ({entries.length})
          </button>
        </div>
        <div class="copi-toolbar-filters">
          <div class="copi-subtabs">
            {(['all', 'log', 'info', 'warn', 'error', 'result'] as LevelFilter[]).map((lv) => (
              <button
                key={lv}
                type="button"
                class={`copi-subtab ${levelFilter === lv ? 'active' : ''}`}
                onClick={() => setLevelFilter(lv)}
              >
                {lv === 'all' ? 'All' : lv}
              </button>
            ))}
          </div>
          {canHookPage && (
            <div style={{ marginLeft: 'auto', display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
              <button
                type="button"
                class="copi-btn sm"
                onClick={() => sharedConsoleHook.evalExpression('document.cookie')}
              >
                document.cookie
              </button>
              <button
                type="button"
                class="copi-btn sm"
                onClick={() => sharedConsoleHook.evalExpression('Object.keys(localStorage)')}
              >
                localStorage keys
              </button>
            </div>
          )}
        </div>
      </div>

      <div class="copi-console-log">
        {filtered.length === 0 ? (
          <div class="copi-empty">
            {dict.consoleReady} <code>document.cookie</code>, <code>location.href</code>
          </div>
        ) : (
          filtered.map((entry) => (
            <div key={entry.id} class={`copi-console-line ${entry.level}`}>
              <span style={{ color: 'var(--md-on-surface-muted)', marginRight: '8px', fontSize: '10.5px', fontVariantNumeric: 'tabular-nums' }}>
                {new Date(entry.timestamp).toLocaleTimeString()}
              </span>
              {entry.text}
            </div>
          ))
        )}
      </div>

      <div class="copi-console-input-bar">
        <input
          class="copi-input"
          style={{ flex: 1, fontFamily: 'var(--md-mono)' }}
          placeholder={dict.consolePlaceholder}
          value={input}
          onInput={(e) => setInput((e.target as HTMLInputElement).value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              run();
            } else if (e.key === 'ArrowUp' && history.length > 0) {
              e.preventDefault();
              const next = Math.min(histIdx + 1, history.length - 1);
              setHistIdx(next);
              setInput(history[next]);
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              const next = histIdx - 1;
              setHistIdx(next);
              setInput(next >= 0 ? history[next] : '');
            }
          }}
        />
        <button type="button" class="copi-btn primary" onClick={run}>
          {dict.run}
        </button>
      </div>
    </div>
  );
}
