import type { JSX } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { maskSecretValue, scanForTokens } from '../../core/decoders';
import type { I18nDict } from '../../core/i18n';
import { downloadTextFile } from '../../core/page-utils';
import type { CookieItem, NetworkEntry, StorageEntry, TokenFinding } from '../../types';
import { CopyIcon } from '../icons';
import { DetailBar, type DetailPaneMode, initialDetailMode } from './DetailBar';
import { M3ActionMenu, M3SplitCopy } from './M3Menu';
import { ValueInspector } from './ValueInspector';

type TokenFilter = 'all' | 'jwt' | 'bearer' | 'csrf' | 'api-key' | 'session-token';
type TokenCopyFmt = 'json' | 'plain';

const TOKEN_FILTER_TABS: ReadonlyArray<readonly [TokenFilter, string]> = [
  ['all', 'All'],
  ['jwt', 'JWT'],
  ['bearer', 'Bearer'],
  ['csrf', 'CSRF'],
  ['api-key', 'API Key'],
  ['session-token', 'Session'],
];

interface TokensTabProps {
  dict: I18nDict;
  cookies: CookieItem[];
  localEntries: StorageEntry[];
  sessionEntries: StorageEntry[];
  networkEntries: NetworkEntry[];
  maskSecrets?: boolean;
  onCopy: (text: string, label?: string) => void;
}

export function TokensTab({
  dict,
  cookies,
  localEntries,
  sessionEntries,
  networkEntries,
  maskSecrets = false,
  onCopy,
}: TokensTabProps): JSX.Element {
  const findings = useMemo(
    () =>
      scanForTokens({
        cookies,
        localStorage: localEntries,
        sessionStorage: sessionEntries,
        network: networkEntries,
      }),
    [cookies, localEntries, sessionEntries, networkEntries],
  );

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<TokenFilter>('all');
  const [query, setQuery] = useState('');
  const [copyFmt, setCopyFmt] = useState<TokenCopyFmt>('json');
  const [detailMode, setDetailMode] = useState<DetailPaneMode>(() => initialDetailMode());

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return findings.filter((f) => {
      if (filter !== 'all' && f.kind !== filter) return false;
      if (!q) return true;
      return f.location.toLowerCase().includes(q) || f.kind.includes(q) || f.source.toLowerCase().includes(q) || f.value.toLowerCase().includes(q);
    });
  }, [findings, filter, query]);

  const selected: TokenFinding | null = filtered.find((f) => f.id === selectedId) ?? filtered[0] ?? null;
  const formatTokens = (fmt: TokenCopyFmt) =>
    fmt === 'plain' ? filtered.map((f) => `${f.kind}:${f.location}=${f.value}`).join('\n') : JSON.stringify(filtered, null, 2);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div class="copi-toolbar">
        <div class="copi-toolbar-row">
          <input
            class="copi-input copi-search"
            type="text"
            placeholder="Filter tokens..."
            value={query}
            onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
            style={{ height: '30px', padding: '4px 12px' }}
          />
          <span class="copi-badge amber">{filtered.length} / {findings.length}</span>
        </div>
        <div class="copi-toolbar-filters">
          <div class="copi-subtabs">
            {TOKEN_FILTER_TABS.map(([id, label]) => (
              <button key={id} type="button" class={`copi-subtab ${filter === id ? 'active' : ''}`} onClick={() => setFilter(id)}>
                {label}
              </button>
            ))}
          </div>
          <div style={{ marginLeft: 'auto', display: 'flex', gap: '5px', alignItems: 'center' }}>
            <M3SplitCopy
              value={copyFmt}
              options={[
                { value: 'json', label: 'JSON', hint: '.json' },
                { value: 'plain', label: 'Plain', hint: '.txt' },
              ]}
              disabled={filtered.length === 0}
              formatAriaLabel="Tokens Copy All format"
              onCopy={() => onCopy(formatTokens(copyFmt), `Copied ${filtered.length} token(s) as ${copyFmt.toUpperCase()}`)}
              onChange={setCopyFmt}
            />
            <M3ActionMenu
              label="Export"
              ariaLabel="Tokens export menu"
              disabled={filtered.length === 0}
              items={[
                { id: 'json', label: 'Download JSON', hint: '.json', onSelect: () => downloadTextFile('copi-tokens.json', formatTokens('json'), 'application/json') },
                { id: 'txt', label: 'Download Plain', hint: '.txt', onSelect: () => downloadTextFile('copi-tokens.txt', formatTokens('plain'), 'text/plain') },
              ]}
            />
          </div>
        </div>
      </div>

      <div class={`copi-split detail-${detailMode}`}>
        <div class="copi-list-pane">
          {filtered.length === 0 ? (
            <div class="copi-empty">{findings.length === 0 ? dict.tokensEmpty : 'No tokens match current filter.'}</div>
          ) : (
            filtered.map((f) => (
              <div
                key={f.id}
                class={`copi-row ${selected?.id === f.id ? 'selected' : ''}`}
                onClick={() => {
                  setSelectedId(f.id);
                  if (detailMode === 'min') setDetailMode('open');
                }}
              >
                <div class="copi-row-top">
                  <span
                    class={`copi-badge ${
                      f.kind === 'jwt'
                        ? 'violet'
                        : f.kind === 'bearer'
                          ? 'amber'
                          : f.kind === 'csrf'
                            ? 'sky'
                            : 'green'
                    }`}
                  >
                    {f.kind.toUpperCase()}
                  </span>
                  <span class="copi-badge muted">{f.source}</span>
                  {f.jwt?.expiresInText && (
                    <span class={`copi-badge ${f.jwt.isExpired ? 'red' : 'green'}`}>
                      {f.jwt.isExpired ? 'Expired' : 'Active'}
                    </span>
                  )}
                  <button
                    type="button"
                    class="copi-row-copy"
                    style={{ marginLeft: 'auto' }}
                    title="Copy token"
                    aria-label={`Copy ${f.location}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onCopy(f.value, `Copied ${f.kind.toUpperCase()} token`);
                    }}
                  >
                    <CopyIcon size={13} />
                  </button>
                </div>
                <div class="copi-row-name">{f.location}</div>
                <div class="copi-row-val">{maskSecrets ? maskSecretValue(f.value) : f.preview}</div>
              </div>
            ))
          )}
        </div>

        <div class="copi-detail-pane">
          <DetailBar
            label={selected ? `${selected.kind.toUpperCase()} · ${selected.location}` : 'Detail'}
            mode={detailMode}
            onModeChange={setDetailMode}
            onQuickCopy={selected ? () => onCopy(selected.value, 'Token copied') : undefined}
            quickCopyTitle="Copy token"
          />
          <div class="copi-detail-content">
          {selected ? (
            <div>
              <div class="copi-card" style={{ padding: '8px 10px', marginBottom: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <span class="copi-badge violet">{selected.kind.toUpperCase()}</span>
                  <span class="copi-badge muted">{selected.source}</span>
                  <button
                    type="button"
                    class="copi-btn primary sm"
                    style={{ marginLeft: 'auto' }}
                    onClick={() => onCopy(selected.value, 'Token copied')}
                  >
                    <CopyIcon size={13} /> Copy Token
                  </button>
                </div>
              </div>
              <ValueInspector value={selected.value} maskSecrets={maskSecrets} onCopy={onCopy} />
            </div>
          ) : (
            <div class="copi-empty">{dict.tokensSelect}</div>
          )}
          </div>
        </div>
      </div>
    </div>
  );
}
