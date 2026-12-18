import type { JSX } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { inspectValue, maskSecretValue, reencodeJwt } from '../../core/decoders';
import { CopyIcon } from '../icons';

interface ValueInspectorProps {
  value: string;
  maskSecrets?: boolean;
  onCopy: (text: string, label?: string) => void;
}

type ViewTab = 'smart' | 'raw' | 'jwt' | 'json' | 'url' | 'base64';

export function ValueInspector({ value, maskSecrets = false, onCopy }: ValueInspectorProps): JSX.Element {
  const decoded = useMemo(() => inspectValue(value), [value]);
  const [view, setView] = useState<ViewTab>('smart');
  const [jwtDraft, setJwtDraft] = useState<{ headerText: string; payloadText: string; output: string; error: string | null } | null>(null);

  const activeTab: ViewTab = useMemo(() => {
    if (view !== 'smart') return view;
    if (decoded.jwt) return 'jwt';
    if (decoded.jsonFormatted) return 'json';
    if (decoded.urlDecodedJson || decoded.urlDecoded) return 'url';
    if (decoded.base64Decoded) return 'base64';
    return 'raw';
  }, [view, decoded]);

  return (
    <div class="copi-card">
      <div class="copi-card-title">
        <span>Auto-Decoder ({value.length} chars)</span>
        <div style={{ display: 'flex', gap: '4px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div class="copi-subtabs">
            {decoded.jwt && (
              <button
                type="button"
                class={`copi-subtab ${activeTab === 'jwt' ? 'active' : ''}`}
                onClick={() => setView('jwt')}
              >
                JWT
              </button>
            )}
            {decoded.jsonFormatted && (
              <button
                type="button"
                class={`copi-subtab ${activeTab === 'json' ? 'active' : ''}`}
                onClick={() => setView('json')}
              >
                JSON
              </button>
            )}
            {decoded.urlDecoded && (
              <button
                type="button"
                class={`copi-subtab ${activeTab === 'url' ? 'active' : ''}`}
                onClick={() => setView('url')}
              >
                URL
              </button>
            )}
            {decoded.base64Decoded && (
              <button
                type="button"
                class={`copi-subtab ${activeTab === 'base64' ? 'active' : ''}`}
                onClick={() => setView('base64')}
              >
                Base64
              </button>
            )}
            <button
              type="button"
              class={`copi-subtab ${activeTab === 'raw' ? 'active' : ''}`}
              onClick={() => setView('raw')}
            >
              Raw
            </button>
          </div>
          <button
            type="button"
            class="copi-btn sm"
            onClick={() => onCopy(value, 'Raw value copied')}
          >
            <CopyIcon /> Copy
          </button>
        </div>
      </div>

      {maskSecrets ? (
        <pre class="copi-pre">{value ? `${maskSecretValue(value)}  (Masked — click Copy for original)` : '(empty)'}</pre>
      ) : activeTab === 'jwt' && decoded.jwt ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div class="copi-row-badges" style={{ alignItems: 'center' }}>
            <span class="copi-badge violet">JWT {String(decoded.jwt.header.alg ?? 'unknown')}</span>
            {decoded.jwt.expiresInText && (
              <span class={`copi-badge ${decoded.jwt.isExpired ? 'red' : 'green'}`}>
                {decoded.jwt.expiresInText}
              </span>
            )}
            {decoded.jwt.expiresAt && (
              <span class="copi-badge muted">
                exp: {new Date(decoded.jwt.expiresAt * 1000).toLocaleString()}
              </span>
            )}
            <div style={{ marginLeft: 'auto', display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
              <button
                type="button"
                class="copi-btn sm"
                onClick={() => onCopy(JSON.stringify(decoded.jwt!.header, null, 2), 'JWT header copied')}
              >
                <CopyIcon /> Header
              </button>
              <button
                type="button"
                class="copi-btn sm"
                onClick={() => onCopy(JSON.stringify(decoded.jwt!.payload, null, 2), 'JWT payload copied')}
              >
                <CopyIcon /> Payload
              </button>
              <button
                type="button"
                class={`copi-btn sm ${jwtDraft ? 'primary' : ''}`}
                onClick={() =>
                  setJwtDraft(
                    jwtDraft
                      ? null
                      : {
                          headerText: JSON.stringify(decoded.jwt!.header, null, 2),
                          payloadText: JSON.stringify(decoded.jwt!.payload, null, 2),
                          output: '',
                          error: null,
                        },
                  )
                }
              >
                {jwtDraft ? 'Close Workbench' : 'Tamper / Edit'}
              </button>
            </div>
          </div>

          {jwtDraft ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div class="copi-badge amber" style={{ alignSelf: 'flex-start' }}>
                Unsigned / signature unverified — for local testing only
              </div>
              <label class="copi-field">
                <span class="copi-label">Header JSON</span>
                <textarea
                  class="copi-textarea"
                  style={{ minHeight: '72px' }}
                  value={jwtDraft.headerText}
                  onInput={(e) => setJwtDraft({ ...jwtDraft, headerText: (e.target as HTMLTextAreaElement).value })}
                />
              </label>
              <label class="copi-field">
                <span class="copi-label">Payload JSON</span>
                <textarea
                  class="copi-textarea"
                  style={{ minHeight: '110px' }}
                  value={jwtDraft.payloadText}
                  onInput={(e) => setJwtDraft({ ...jwtDraft, payloadText: (e.target as HTMLTextAreaElement).value })}
                />
              </label>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  class="copi-btn sm"
                  onClick={() => {
                    try {
                      const h = JSON.parse(jwtDraft.headerText) as Record<string, unknown>;
                      const nextH = { ...h, alg: 'none' };
                      const p = JSON.parse(jwtDraft.payloadText) as Record<string, unknown>;
                      setJwtDraft({
                        headerText: JSON.stringify(nextH, null, 2),
                        payloadText: jwtDraft.payloadText,
                        output: reencodeJwt(nextH, p, ''),
                        error: null,
                      });
                    } catch (err) {
                      setJwtDraft({ ...jwtDraft, error: err instanceof Error ? err.message : String(err) });
                    }
                  }}
                >
                  Set alg: none
                </button>
                <button
                  type="button"
                  class="copi-btn primary sm"
                  onClick={() => {
                    try {
                      const h = JSON.parse(jwtDraft.headerText) as Record<string, unknown>;
                      const p = JSON.parse(jwtDraft.payloadText) as Record<string, unknown>;
                      setJwtDraft({
                        ...jwtDraft,
                        output: reencodeJwt(h, p, decoded.jwt!.signature),
                        error: null,
                      });
                    } catch (err) {
                      setJwtDraft({ ...jwtDraft, error: err instanceof Error ? err.message : String(err) });
                    }
                  }}
                >
                  Re-encode JWT
                </button>
                {jwtDraft.output && (
                  <button
                    type="button"
                    class="copi-btn sm"
                    onClick={() => onCopy(jwtDraft.output, 'Re-encoded JWT copied (unsigned/unverified)')}
                  >
                    <CopyIcon /> Copy Token
                  </button>
                )}
              </div>
              {jwtDraft.error && <div class="copi-diff-del">{jwtDraft.error}</div>}
              {jwtDraft.output && <pre class="copi-pre">{jwtDraft.output}</pre>}
            </div>
          ) : (
            <>
              <div>
                <div class="copi-label" style={{ marginBottom: '4px' }}>Header</div>
                <pre class="copi-pre">{JSON.stringify(decoded.jwt.header, null, 2)}</pre>
              </div>
              <div>
                <div class="copi-label" style={{ marginBottom: '4px' }}>Payload</div>
                <pre class="copi-pre">{JSON.stringify(decoded.jwt.payload, null, 2)}</pre>
              </div>
            </>
          )}
        </div>
      ) : activeTab === 'json' && decoded.jsonFormatted ? (
        <pre class="copi-pre">{decoded.jsonFormatted}</pre>
      ) : activeTab === 'url' && decoded.urlDecoded ? (
        <pre class="copi-pre">{decoded.urlDecodedJson ?? decoded.urlDecoded}</pre>
      ) : activeTab === 'base64' && decoded.base64Decoded ? (
        <pre class="copi-pre">{decoded.base64DecodedJson ?? decoded.base64Decoded}</pre>
      ) : (
        <pre class="copi-pre">{value || '(empty)'}</pre>
      )}
    </div>
  );
}
