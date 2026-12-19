import type { JSX } from 'preact';
import type { I18nDict } from '../../core/i18n';
import type { CookieItem, CookieMutationInput, SameSiteMode } from '../../types';
import { M3Select } from './M3Menu';

export type CookieDraft = CookieMutationInput;

export const EMPTY_DRAFT: CookieDraft = {
  name: '',
  value: '',
  domain: '',
  path: '/',
  secure: false,
  httpOnly: false,
  sameSite: 'lax',
};

const EXPIRY_PRESETS: ReadonlyArray<readonly [string, string]> = [
  ['Session', ''], ['+1h', '1'], ['+1d', '24'], ['+7d', '168'], ['+30d', '720'], ['+1y', '8760'],
];

export function toMutationInput(c: CookieItem, override?: Partial<CookieMutationInput>): CookieMutationInput {
  return {
    name: c.name, value: c.value, domain: c.domain, path: c.path,
    secure: c.secure, httpOnly: c.httpOnly, sameSite: c.sameSite,
    expirationDate: c.expirationDate, storeId: c.storeId, partitionKey: c.partitionKey,
    ...override,
  };
}

export function createNewCookieDraft(domain: string): { draft: CookieDraft; expHours: string } {
  return {
    draft: {
      ...EMPTY_DRAFT,
      domain,
      secure: typeof location !== 'undefined' && location.protocol === 'https:',
    },
    expHours: '24',
  };
}

export function createEditCookieDraft(c: CookieItem): { draft: CookieDraft; expHours: string } {
  const expHours = c.expirationDate
    ? String(Math.max(1, Math.round((c.expirationDate - Date.now() / 1000) / 3600)))
    : '';
  return {
    draft: toMutationInput(c, {
      path: c.path || '/',
      secure: Boolean(c.secure),
      httpOnly: Boolean(c.httpOnly),
      sameSite: c.sameSite || 'unspecified',
    }),
    expHours,
  };
}

export function createCloneCookieDraft(c: CookieItem): { draft: CookieDraft; expHours: string } {
  const expHours = c.expirationDate
    ? String(Math.max(1, Math.round((c.expirationDate - Date.now() / 1000) / 3600)))
    : '24';
  return {
    draft: toMutationInput(c, {
      name: `${c.name}_copy`,
      path: c.path || '/',
      secure: Boolean(c.secure),
      httpOnly: Boolean(c.httpOnly),
      sameSite: c.sameSite || 'unspecified',
    }),
    expHours,
  };
}

export function resolveExpiryTimestamp(expHours: string): number | undefined {
  const hoursNum = Number(expHours);
  return expHours.trim() !== '' && Number.isFinite(hoursNum) && hoursNum > 0
    ? Math.floor(Date.now() / 1000 + hoursNum * 3600)
    : undefined;
}

export interface CookieEditorFormProps {
  dict: I18nDict;
  draft: CookieDraft;
  expHours: string;
  busy: boolean;
  canReadHttpOnly: boolean;
  onDraftChange: (next: CookieDraft) => void;
  onExpHoursChange: (hrs: string) => void;
  onSave: () => void;
  onCancel: () => void;
  onNotify: (msg: string) => void;
}

export function CookieEditorForm({
  dict, draft, expHours, busy, canReadHttpOnly,
  onDraftChange, onExpHoursChange, onSave, onCancel, onNotify,
}: CookieEditorFormProps): JSX.Element {
  const formatJsonValue = (pretty: boolean) => {
    try {
      const parsed = JSON.parse(draft.value);
      onDraftChange({ ...draft, value: pretty ? JSON.stringify(parsed, null, 2) : JSON.stringify(parsed) });
    } catch {
      onNotify('Value is not valid JSON.');
    }
  };

  return (
    <div class="copi-card">
      <div class="copi-card-title">
        <span>{draft.name ? `${dict.edit}: ${draft.name}` : 'New Cookie'}</span>
        <button type="button" class="copi-btn sm" onClick={onCancel}>{dict.cancel}</button>
      </div>
      <div class="copi-form-grid">
        <label class="copi-field">
          <span class="copi-label">Name</span>
          <input
            class="copi-input"
            value={draft.name}
            onInput={(e) => onDraftChange({ ...draft, name: (e.target as HTMLInputElement).value })}
            placeholder="session_id"
          />
        </label>
        <label class="copi-field">
          <span class="copi-label">Domain</span>
          <input
            class="copi-input"
            value={draft.domain ?? ''}
            onInput={(e) => onDraftChange({ ...draft, domain: (e.target as HTMLInputElement).value })}
            placeholder="example.com"
          />
        </label>
        <label class="copi-field full">
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span class="copi-label">Value</span>
            <button
              type="button"
              class="copi-btn sm"
              style={{ marginLeft: 'auto', minHeight: '22px', padding: '0 8px', fontSize: '11px' }}
              onClick={() => formatJsonValue(true)}
            >
              Prettify JSON
            </button>
            <button
              type="button"
              class="copi-btn sm"
              style={{ minHeight: '22px', padding: '0 8px', fontSize: '11px' }}
              onClick={() => formatJsonValue(false)}
            >
              Minify
            </button>
          </div>
          <textarea
            class="copi-textarea"
            value={draft.value}
            onInput={(e) => onDraftChange({ ...draft, value: (e.target as HTMLTextAreaElement).value })}
          />
        </label>
        <label class="copi-field">
          <span class="copi-label">Path</span>
          <input
            class="copi-input"
            value={draft.path ?? '/'}
            onInput={(e) => onDraftChange({ ...draft, path: (e.target as HTMLInputElement).value })}
          />
        </label>
        <label class="copi-field">
          <span class="copi-label">SameSite</span>
          <M3Select
            value={draft.sameSite ?? 'unspecified'}
            options={[
              { value: 'unspecified', label: 'Unspecified' },
              { value: 'lax', label: 'Lax' },
              { value: 'strict', label: 'Strict' },
              { value: 'no_restriction', label: 'None (Secure)' },
            ]}
            onChange={(val) => onDraftChange({ ...draft, sameSite: val as SameSiteMode })}
            ariaLabel="SameSite mode"
            style={{ width: '100%' }}
          />
        </label>
        <label class="copi-field full">
          <span class="copi-label">Expires in (hours, empty for Session cookie)</span>
          <input
            class="copi-input"
            type="number"
            min="0"
            value={expHours}
            onInput={(e) => onExpHoursChange((e.target as HTMLInputElement).value)}
            placeholder="24"
          />
          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginTop: '4px' }}>
            {EXPIRY_PRESETS.map(([lbl, hrs]) => (
              <button
                key={lbl}
                type="button"
                class={`copi-btn sm ${expHours === hrs ? 'primary' : ''}`}
                style={{ minHeight: '24px', padding: '0 9px', fontSize: '11px' }}
                onClick={() => onExpHoursChange(hrs)}
              >
                {lbl}
              </button>
            ))}
          </div>
        </label>
        <div class="copi-field full">
          <div class="copi-checks">
            <label class="copi-check">
              <input
                type="checkbox"
                checked={Boolean(draft.secure)}
                onChange={(e) => onDraftChange({ ...draft, secure: (e.target as HTMLInputElement).checked })}
              />
              Secure
            </label>
            <label class="copi-check">
              <input
                type="checkbox"
                disabled={!canReadHttpOnly}
                checked={Boolean(draft.httpOnly)}
                onChange={(e) => onDraftChange({ ...draft, httpOnly: (e.target as HTMLInputElement).checked })}
              />
              HttpOnly {!canReadHttpOnly && '(Extension/GM)'}
            </label>
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
        <button type="button" class="copi-btn primary" disabled={busy} onClick={onSave}>{dict.save}</button>
      </div>
    </div>
  );
}
