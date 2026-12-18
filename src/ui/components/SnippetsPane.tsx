import type { JSX } from 'preact';
import { DEFAULT_SNIPPETS, runSnippetCode } from '../../core/page-utils';
import type { SnippetItem } from '../../types';
import { TrashIcon } from '../icons';

export interface SnippetDraft {
  id?: string;
  name: string;
  code: string;
  autoRunDomain: string;
}

export interface SnippetsPaneProps {
  snippets: SnippetItem[];
  canHookPage: boolean;
  currentDomain: string;
  editingSnippet: SnippetDraft | null;
  onEditSnippetChange: (next: SnippetDraft | null) => void;
  onSaveSnippets: (snippets: SnippetItem[]) => Promise<void>;
  onNotify: (msg: string) => void;
}

export function SnippetsPane({
  snippets,
  canHookPage,
  currentDomain,
  editingSnippet,
  onEditSnippetChange,
  onSaveSnippets,
  onNotify,
}: SnippetsPaneProps): JSX.Element {
  const handleSaveSnippet = async () => {
    if (!editingSnippet || !editingSnippet.name.trim() || !editingSnippet.code.trim()) {
      onNotify('Snippet name and code are required.');
      return;
    }
    const cleanDomain = editingSnippet.autoRunDomain.trim().toLowerCase();
    const next: SnippetItem[] = editingSnippet.id
      ? snippets.map((s) =>
          s.id === editingSnippet.id
            ? { ...s, name: editingSnippet.name.trim(), code: editingSnippet.code, autoRunDomain: cleanDomain || undefined }
            : s,
        )
      : [
          {
            id: `snip-${Date.now().toString(36)}`,
            name: editingSnippet.name.trim(),
            code: editingSnippet.code,
            autoRunDomain: cleanDomain || undefined,
            createdAt: Date.now(),
          },
          ...snippets,
        ];
    await onSaveSnippets(next);
    onEditSnippetChange(null);
    onNotify('Snippet saved.');
  };

  const handleRunSnippet = (s: SnippetItem) => {
    const res = runSnippetCode(s.code);
    onNotify(res.ok ? `Ran "${s.name}": ${res.result}` : `Error: ${res.result}`);
  };

  const handleToggleAutoRun = async (s: SnippetItem) => {
    const nextDomain = s.autoRunDomain ? undefined : currentDomain;
    const next = snippets.map((item) => (item.id === s.id ? { ...item, autoRunDomain: nextDomain } : item));
    await onSaveSnippets(next);
    onNotify(nextDomain ? `Auto-run enabled on ${nextDomain}.` : 'Auto-run disabled.');
  };

  return (
    <div>
      {editingSnippet && (
        <div class="copi-card">
          <div class="copi-card-title">
            <span>{editingSnippet.id ? 'Edit Snippet' : 'New Quick Snippet'}</span>
            <button type="button" class="copi-btn sm" onClick={() => onEditSnippetChange(null)}>
              Cancel
            </button>
          </div>
          <div class="copi-form-grid">
            <label class="copi-field">
              <span class="copi-label">Name</span>
              <input
                class="copi-input"
                value={editingSnippet.name}
                onInput={(e) => onEditSnippetChange({ ...editingSnippet, name: (e.target as HTMLInputElement).value })}
                placeholder="Dump Auth Token"
              />
            </label>
            <label class="copi-field">
              <span class="copi-label">Auto-run Domain (optional)</span>
              <input
                class="copi-input"
                value={editingSnippet.autoRunDomain}
                onInput={(e) =>
                  onEditSnippetChange({ ...editingSnippet, autoRunDomain: (e.target as HTMLInputElement).value })
                }
                placeholder={currentDomain}
              />
            </label>
            <label class="copi-field full">
              <span class="copi-label">JavaScript</span>
              <textarea
                class="copi-textarea"
                style={{ minHeight: '110px' }}
                value={editingSnippet.code}
                onInput={(e) => onEditSnippetChange({ ...editingSnippet, code: (e.target as HTMLTextAreaElement).value })}
              />
            </label>
          </div>
          <div style={{ marginTop: '10px' }}>
            <button type="button" class="copi-btn primary" onClick={handleSaveSnippet}>
              Save Snippet
            </button>
          </div>
        </div>
      )}

      {snippets.length === 0 && !editingSnippet && (
        <div class="copi-empty" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
          <span>No snippets saved.</span>
          <button
            type="button"
            class="copi-btn sm"
            onClick={async () => {
              await onSaveSnippets(DEFAULT_SNIPPETS);
              onNotify(`Restored ${DEFAULT_SNIPPETS.length} default snippets.`);
            }}
          >
            Restore Default Snippets
          </button>
        </div>
      )}

      {snippets.map((s) => (
        <div key={s.id} class="copi-card">
          <div class="copi-card-title">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ color: 'var(--md-on-surface)', fontWeight: 600 }}>{s.name}</span>
              {s.autoRunDomain && <span class="copi-badge green">Auto: {s.autoRunDomain}</span>}
            </div>
            <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
              {canHookPage && (
                <button type="button" class="copi-btn primary sm" onClick={() => handleRunSnippet(s)}>
                  Run
                </button>
              )}
              <button type="button" class={`copi-btn sm ${s.autoRunDomain ? 'primary' : ''}`} onClick={() => handleToggleAutoRun(s)}>
                {s.autoRunDomain ? 'Disable Auto' : 'Auto on Site'}
              </button>
              <button
                type="button"
                class="copi-btn sm"
                onClick={() =>
                  onEditSnippetChange({
                    id: s.id,
                    name: s.name,
                    code: s.code,
                    autoRunDomain: s.autoRunDomain ?? '',
                  })
                }
              >
                Edit
              </button>
              <button
                type="button"
                class="copi-btn danger sm"
                aria-label="Delete snippet"
                onClick={async () => {
                  await onSaveSnippets(snippets.filter((x) => x.id !== s.id));
                  onNotify('Snippet deleted.');
                }}
              >
                <TrashIcon />
              </button>
            </div>
          </div>
          <pre class="copi-pre" style={{ maxHeight: '90px' }}>
            {s.code}
          </pre>
        </div>
      ))}
    </div>
  );
}
