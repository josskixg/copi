import type { JSX } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { scanForTokens } from '../../core/decoders';
import type { CookieItem, NetworkEntry, StorageEntry, TokenFinding } from '../../types';
import { CopyIcon } from '../icons';
import { ValueInspector } from './ValueInspector';

interface TokensTabProps {
  cookies: CookieItem[];
  localEntries: StorageEntry[];
  sessionEntries: StorageEntry[];
  networkEntries: NetworkEntry[];
  onCopy: (text: string, label?: string) => void;
}

export function TokensTab({
  cookies,
  localEntries,
  sessionEntries,
  networkEntries,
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
  const selected: TokenFinding | null = findings.find((f) => f.id === selectedId) ?? findings[0] ?? null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div class="copi-toolbar">
        <span style={{ fontSize: '12px', color: 'var(--text-1)' }}>
          Auto-Scanner mendeteksi <b>{findings.length}</b> token/secret di Cookie, Storage &amp; Network headers.
        </span>
      </div>

      <div class="copi-split">
        <div class="copi-list-pane">
          {findings.length === 0 ? (
            <div class="copi-empty">Belum ada JWT, Bearer token, CSRF, atau API key terdeteksi.</div>
          ) : (
            findings.map((f) => (
              <div
                key={f.id}
                class={`copi-row ${selected?.id === f.id ? 'selected' : ''}`}
                onClick={() => setSelectedId(f.id)}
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
                </div>
                <div class="copi-row-name">{f.location}</div>
                <div class="copi-row-val">{f.preview}</div>
              </div>
            ))
          )}
        </div>

        <div class="copi-detail-pane">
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
                <div style={{ fontFamily: 'var(--mono)', fontSize: '12px', color: 'var(--accent)', wordBreak: 'break-all' }}>
                  {selected.location}
                </div>
              </div>
              <ValueInspector value={selected.value} onCopy={onCopy} />
            </div>
          ) : (
            <div class="copi-empty">Pilih temuan token untuk decode otomatis.</div>
          )}
        </div>
      </div>
    </div>
  );
}
