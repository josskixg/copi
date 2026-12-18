import type { JSX } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { maskSecretValue, scanForTokens } from '../../core/decoders';
import type { I18nDict } from '../../core/i18n';
import { downloadTextFile } from '../../core/page-utils';
import type { CookieItem, NetworkEntry, StorageEntry, TokenFinding } from '../../types';
import { CopyIcon } from '../icons';
import { DetailBar, type DetailPaneMode, initialDetailMode } from './DetailBar';
import { ValueInspector } from './ValueInspector';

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
  const [detailMode, setDetailMode] = useState<DetailPaneMode>(() => initialDetailMode());
  const selected: TokenFinding | null = findings.find((f) => f.id === selectedId) ?? findings[0] ?? null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div class="copi-toolbar">
        <span style={{ fontSize: '12px', color: 'var(--md-on-surface-variant)' }}>
          <b>{findings.length}</b> {dict.tokensFound}
        </span>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: '5px' }}>
          <button
            type="button"
            class="copi-btn sm"
            disabled={findings.length === 0}
            onClick={() => onCopy(JSON.stringify(findings, null, 2), `Copied ${findings.length} token finding(s) as JSON`)}
          >
            <CopyIcon /> Copy All
          </button>
          <button
            type="button"
            class="copi-btn sm"
            disabled={findings.length === 0}
            onClick={() => downloadTextFile('copi-tokens.json', JSON.stringify(findings, null, 2), 'application/json')}
          >
            .json
          </button>
        </div>
      </div>

      <div class={`copi-split detail-${detailMode}`}>
        <div class="copi-list-pane">
          {findings.length === 0 ? (
            <div class="copi-empty">{dict.tokensEmpty}</div>
          ) : (
            findings.map((f) => (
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
              <div class="copi-card">
                <div class="copi-card-title">
                  <span>{selected.kind.toUpperCase()} · {selected.source}</span>
                  <button
                    type="button"
                    class="copi-btn primary sm"
                    onClick={() => onCopy(selected.value, 'Token copied')}
                  >
                    <CopyIcon /> Copy Token
                  </button>
                </div>
                <div style={{ fontFamily: 'var(--md-mono)', fontSize: '12px', color: 'var(--md-primary)', wordBreak: 'break-all' }}>
                  {selected.location}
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
