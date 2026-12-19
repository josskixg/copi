import type { JSX } from 'preact';
import { useMemo } from 'preact/hooks';
import { diffSessions, type SessionSnapshotInput } from '../../core/diff';
import type { SessionProfile } from '../../types';
import { CopyIcon } from '../icons';
import { M3Select } from './M3Menu';

export interface VaultDiffPaneProps {
  profiles: SessionProfile[];
  liveSnapshot: SessionSnapshotInput;
  flowBaseline: SessionProfile | null;
  diffBaseId: string;
  diffTargetId: string;
  onBaseChange: (id: string) => void;
  onTargetChange: (id: string) => void;
  onCopy?: (text: string, label?: string) => void;
}

export function VaultDiffPane({
  profiles,
  liveSnapshot,
  flowBaseline,
  diffBaseId,
  diffTargetId,
  onBaseChange,
  onTargetChange,
  onCopy,
}: VaultDiffPaneProps): JSX.Element {
  const resolvedTargetId = diffTargetId || (flowBaseline ? 'live' : profiles[0]?.id || 'live');

  const diffReport = useMemo(() => {
    const resolveSnap = (id: string): SessionSnapshotInput => {
      if (id === 'baseline' && flowBaseline) return flowBaseline;
      if (id === 'live') return liveSnapshot;
      return profiles.find((p) => p.id === id) ?? liveSnapshot;
    };
    return diffSessions(resolveSnap(diffBaseId), resolveSnap(resolvedTargetId));
  }, [diffBaseId, resolvedTargetId, profiles, liveSnapshot, flowBaseline]);

  const snapshotOptions = [
    { value: 'live', label: 'Current Live Session' },
    ...(flowBaseline
      ? [{ value: 'baseline', label: 'Captured Flow Baseline', hint: new Date(flowBaseline.createdAt).toLocaleTimeString() }]
      : []),
    ...profiles.map((p) => ({ value: p.id, label: p.name, hint: p.domain })),
  ];

  const sections = (
    [
      ['Cookies', diffReport.cookies],
      ['localStorage', diffReport.localStorage],
      ['sessionStorage', diffReport.sessionStorage],
    ] as const
  ).filter(([, list]) => list.length > 0);

  return (
    <div>
      <div class="copi-card">
        <div class="copi-card-title">
          <span>Compare Sessions (Base → Target)</span>
          <div style={{ display: 'flex', gap: '5px', alignItems: 'center', flexWrap: 'wrap' }}>
            <span class="copi-badge amber">{diffReport.totalChanges} changes</span>
            <button
              type="button"
              class="copi-btn sm"
              disabled={diffBaseId === resolvedTargetId}
              onClick={() => {
                onBaseChange(resolvedTargetId);
                onTargetChange(diffBaseId);
              }}
            >
              Swap
            </button>
            {onCopy && (
              <button
                type="button"
                class="copi-btn sm"
                disabled={diffReport.totalChanges === 0}
                onClick={() => onCopy(JSON.stringify(diffReport, null, 2), `Copied diff report (${diffReport.totalChanges} changes)`)}
              >
                <CopyIcon /> JSON
              </button>
            )}
          </div>
        </div>
        <div class="copi-form-grid">
          <label class="copi-field">
            <span class="copi-label">Base Snapshot</span>
            <M3Select
              value={diffBaseId}
              options={snapshotOptions}
              onChange={onBaseChange}
              ariaLabel="Base snapshot"
              style={{ width: '100%' }}
            />
          </label>
          <label class="copi-field">
            <span class="copi-label">Target Snapshot</span>
            <M3Select
              value={resolvedTargetId}
              options={snapshotOptions}
              onChange={onTargetChange}
              ariaLabel="Target snapshot"
              alignEnd
              style={{ width: '100%' }}
            />
          </label>
        </div>
      </div>

      {diffReport.totalChanges === 0 ? (
        <div class="copi-empty">
          {diffBaseId === resolvedTargetId
            ? 'Base and Target point to the same snapshot. Pick two different profiles or sessions above.'
            : 'Both snapshots are identical.'}
        </div>
      ) : (
        sections.map(([label, list]) => (
          <div key={label} class="copi-card">
            <div class="copi-card-title">
              <span>{label} ({list.length})</span>
            </div>
            {list.map((d) => (
              <div
                key={d.key}
                style={{
                  marginBottom: '8px',
                  paddingBottom: '8px',
                  borderBottom: '1px solid var(--md-outline-variant)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                  <span class={`copi-badge ${d.status === 'added' ? 'green' : d.status === 'removed' ? 'red' : 'amber'}`}>
                    {d.status.toUpperCase()}
                  </span>
                  <span style={{ fontFamily: 'var(--md-mono)', fontSize: '12px', fontWeight: 600 }}>{d.key}</span>
                </div>
                {d.before !== null && (
                  <div class="copi-diff-del" style={{ marginBottom: '4px' }}>- {d.before}</div>
                )}
                {d.after !== null && <div class="copi-diff-add">+ {d.after}</div>}
              </div>
            ))}
          </div>
        ))
      )}
    </div>
  );
}
