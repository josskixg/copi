import type { JSX } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { inspectValue } from '../../core/decoders';
import { CopyIcon } from '../icons';

interface ValueInspectorProps {
  value: string;
  onCopy: (text: string, label?: string) => void;
}

type ViewTab = 'smart' | 'raw' | 'jwt' | 'json' | 'url' | 'base64';

export function ValueInspector({ value, onCopy }: ValueInspectorProps): JSX.Element {
  const decoded = useMemo(() => inspectValue(value), [value]);
  const [view, setView] = useState<ViewTab>('smart');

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

      {activeTab === 'jwt' && decoded.jwt ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div class="copi-row-badges">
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
          </div>
          <div>
            <div class="copi-label" style={{ marginBottom: '4px' }}>Header</div>
            <pre class="copi-pre">{JSON.stringify(decoded.jwt.header, null, 2)}</pre>
          </div>
          <div>
            <div class="copi-label" style={{ marginBottom: '4px' }}>Payload</div>
            <pre class="copi-pre">{JSON.stringify(decoded.jwt.payload, null, 2)}</pre>
          </div>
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
