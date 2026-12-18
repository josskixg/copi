import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { sharedConsoleHook } from '../../core/console-hook';
import type { ConsoleEntry } from '../../types';

interface ConsoleTabProps {
  entries: ConsoleEntry[];
  canHookPage: boolean;
}

export function ConsoleTab({ entries, canHookPage }: ConsoleTabProps): JSX.Element {
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);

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
        <button
          type="button"
          class={`copi-btn sm ${sharedConsoleHook.isInstalled() ? 'primary' : ''}`}
          onClick={() => {
            if (sharedConsoleHook.isInstalled()) sharedConsoleHook.uninstall();
            else sharedConsoleHook.install();
          }}
        >
          {sharedConsoleHook.isInstalled() ? '● Hook Active' : 'Enable Console Capture'}
        </button>
        <button type="button" class="copi-btn sm" onClick={() => sharedConsoleHook.clear()}>
          Clear ({entries.length})
        </button>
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

      <div class="copi-console-log">
        {entries.length === 0 ? (
          <div class="copi-empty">
            Console siap. Ketik ekspresi JS di bawah (misal <code>document.cookie</code>, <code>location.href</code>).
          </div>
        ) : (
          entries.map((entry) => (
            <div key={entry.id} class={`copi-console-line ${entry.level}`}>
              <span style={{ color: 'var(--text-2)', marginRight: '8px', fontSize: '10px' }}>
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
          style={{ flex: 1, fontFamily: 'var(--mono)' }}
          placeholder="Evaluate JavaScript expression… (Enter untuk jalankan)"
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
          Run
        </button>
      </div>
    </div>
  );
}
