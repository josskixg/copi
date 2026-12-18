import type { JSX } from 'preact';
import { useMemo } from 'preact/hooks';
import { diffSessions, type SessionSnapshotInput } from '../../core/diff';
import type { SessionProfile } from '../../types';

export interface VaultDiffPaneProps {
  profiles: SessionProfile[];
  liveSnapshot: SessionSnapshotInput;
  flowBaseline: SessionProfile | null;
  diffBaseId: string;
  diffTargetId: string;
  onBaseChange: (id: string) => void;
  onTargetChange: (id: string) => void;
}

export function VaultDiffPane({
  profiles,
  liveSnapshot,
  flowBaseline,
  diffBaseId,
  diffTargetId,
  onBaseChange,
  onTargetChange,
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

  const renderSnapshotOptions = () => (
    <>
      <option value="live">Current Live Session</option>
      {flowBaseline && (
        <option value="baseline">
          Captured Flow Baseline ({new Date(flowBaseline.createdAt).toLocaleTimeString()})
        </option>
      )}
      {profiles.map((p) => (
        <option key={p.id} value={p.id}>
          {p.name} ({p.domain})
        </option>
      ))}
    </>
  );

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
          <span class="copi-badge amber">{diffReport.totalChanges} changes</span>
        </div>
        <div class="copi-form-grid">
          <label class="copi-field">
            <span class="copi-label">Base Snapshot</span>
            <select
              class="copi-select"
              value={diffBaseId}
              onChange={(e) => onBaseChange((e.target as HTMLSelectElement).value)}
            >
              {renderSnapshotOptions()}
            </select>
          </label>
          <label class="copi-field">
            <span class="copi-label">Target Snapshot</span>
            <select
              class="copi-select"
              value={resolvedTargetId}
              onChange={(e) => onTargetChange((e.target as HTMLSelectElement).value)}
            >
              {renderSnapshotOptions()}
            </select>
          </label>
        </div>
      </div>

      {diffReport.totalChanges === 0 ? (
        <div class="copi-empty">Both snapshots are identical.</div>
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
