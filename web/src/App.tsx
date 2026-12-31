import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from './api';
import type { AvailableAction, Meta, Permit, PermitDetail as PermitDetailData, PermitInput, Role } from './types';
import { RoleSwitcher } from './components/RoleSwitcher';
import { PermitList } from './components/PermitList';
import { PermitForm } from './components/PermitForm';
import { PermitDetail } from './components/PermitDetail';

type View = { name: 'list' } | { name: 'new' } | { name: 'detail'; id: string };

export default function App() {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [role, setRole] = useState<Role>('REQUESTER');
  const [permits, setPermits] = useState<Permit[]>([]);
  const [view, setView] = useState<View>({ name: 'list' });
  const [filter, setFilter] = useState('ALL');
  const [detail, setDetail] = useState<PermitDetailData | null>(null);

  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refreshList = useCallback(async () => {
    try {
      setPermits(await api.listPermits());
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load permits.');
    }
  }, []);

  useEffect(() => {
    api.meta().then(setMeta).catch(() => setLoadError('Could not reach the API. Is the server running?'));
    refreshList();
  }, [refreshList]);

  const openDetail = useCallback(
    async (id: string) => {
      setActionError(null);
      try {
        setDetail(await api.getPermit(id, role));
        setView({ name: 'detail', id });
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : 'Failed to open permit.');
      }
    },
    [role],
  );

  // Re-fetch the open permit when the role changes, so available actions update.
  useEffect(() => {
    if (view.name === 'detail') {
      api.getPermit(view.id, role).then(setDetail).catch(() => undefined);
    }
  }, [role, view]);

  const createPermit = async (input: PermitInput) => {
    setBusy(true);
    setFormError(null);
    try {
      const created = await api.createPermit(input);
      await refreshList();
      await openDetail(created.id);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create permit.');
    } finally {
      setBusy(false);
    }
  };

  const runAction = async (action: AvailableAction, comment: string) => {
    if (view.name !== 'detail') return;
    setBusy(true);
    setActionError(null);
    try {
      const updated = await api.applyAction(view.id, {
        action: action.action,
        role,
        actor: nameForRole(role),
        comment: comment || undefined,
      });
      setDetail(updated);
      await refreshList();
    } catch (err) {
      if (err instanceof ApiError) setActionError(err.message);
      else setActionError('Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="app">
      <header className="app__bar">
        <div className="app__brand">
          <span className="app__logo" aria-hidden>
            ▣
          </span>
          <div>
            <strong>PermitFlow</strong>
            <span className="app__tagline">Permit-to-work approvals</span>
          </div>
        </div>
        <RoleSwitcher role={role} onChange={setRole} />
      </header>

      <main className="app__main">
        {loadError && <div className="banner banner--error">{loadError}</div>}

        {view.name === 'list' && (
          <>
            <div className="toolbar">
              <h1>Permits</h1>
              <button type="button" className="btn btn--primary" onClick={() => { setFormError(null); setView({ name: 'new' }); }}>
                + New permit
              </button>
            </div>
            <PermitList permits={permits} filter={filter} onFilter={setFilter} onOpen={openDetail} />
          </>
        )}

        {view.name === 'new' && meta && (
          <>
            <div className="toolbar">
              <h1>New permit</h1>
            </div>
            <PermitForm
              meta={meta}
              submitting={busy}
              error={formError}
              onSubmit={createPermit}
              onCancel={() => setView({ name: 'list' })}
            />
          </>
        )}

        {view.name === 'detail' && detail && (
          <PermitDetail
            data={detail}
            role={role}
            actionError={actionError}
            busy={busy}
            onAction={runAction}
            onBack={() => { setView({ name: 'list' }); refreshList(); }}
          />
        )}
      </main>

      <footer className="app__footer">
        A demo project — fictional data, no real site or people. Switch roles above to walk a permit through its approvals.
      </footer>
    </div>
  );
}

// A stand-in for "the signed-in user's name" per role, for the audit trail.
function nameForRole(role: Role): string {
  switch (role) {
    case 'SUPERVISOR':
      return 'Supervisor (demo)';
    case 'SAFETY_OFFICER':
      return 'Safety officer (demo)';
    default:
      return 'Requester (demo)';
  }
}
