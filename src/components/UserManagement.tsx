import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { ManagedUser, PredictionResult, SessionUser } from '../types';
import { apiFetch, fetchPredictions } from '../utils';
import HistoryList from './HistoryList';
import PredictionResults from './PredictionResults';
import PasswordInput from './PasswordInput';

const states = { active: 'Activa', suspended: 'Suspendida', inactive: 'Desactivada', deleted: 'Eliminada' };
const field = 'w-full rounded-lg border border-outline-variant bg-background px-3 py-2.5 text-on-surface';
const action = 'rounded-lg border border-outline-variant px-3 py-2 font-semibold text-primary hover:bg-surface-container disabled:opacity-50';
const primary = 'rounded-lg bg-primary px-4 py-2.5 font-semibold text-on-primary disabled:opacity-50';
const dateFormat = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' });
const displayDate = (value: string | null) => value ? dateFormat.format(new Date(value)) : 'Sin registro';

export default function UserManagement({ currentUser }: { currentUser: SessionUser }) {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [target, setTarget] = useState<ManagedUser | null>(null);
  const [operation, setOperation] = useState<'create' | 'edit' | 'delete'>('create');
  const [editorVersion, setEditorVersion] = useState(0);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [activity, setActivity] = useState<ManagedUser | null>(null);
  const [records, setRecords] = useState<PredictionResult[]>([]);
  const [historyOffset, setHistoryOffset] = useState(0);
  const [hasHistory, setHasHistory] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    apiFetch(`/api/users?offset=${offset}`, { signal: controller.signal })
      .then((response) => response.json())
      .then((data) => {
        if (controller.signal.aborted) return;
        setUsers(data.users);
        setHasMore(data.hasMore);
      })
      .catch((error: Error) => { if (!controller.signal.aborted) setError(error.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [offset, revision]);

  useEffect(() => {
    if (!activity) return;
    const controller = new AbortController();
    setLoadingHistory(true);
    setError('');
    fetchPredictions(historyOffset, activity.id, controller.signal)
      .then((page) => {
        if (controller.signal.aborted) return;
        setRecords(page.predictions);
        setHasHistory(page.hasMore);
      })
      .catch((error: Error) => { if (!controller.signal.aborted) setError(error.message); })
      .finally(() => { if (!controller.signal.aborted) setLoadingHistory(false); });
    return () => controller.abort();
  }, [activity, historyOffset]);

  const openEditor = (action: typeof operation, user: ManagedUser | null = null) => {
    setTarget(user);
    setOperation(action);
    setEditorVersion(value => value + 1);
    setFormError('');
    setNotice('');
    dialog.current?.showModal();
  };

  const openActivity = (user: ManagedUser) => {
    setActivity(user);
    setHistoryOffset(0);
    setHasHistory(false);
    setRecords([]);
    setSelected(null);
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    if (values.password !== values.confirmation) {
      setFormError('Las contraseñas deben coincidir.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      const ownAccount = target?.id === currentUser.id;
      await apiFetch('/api/users', {
        method: operation === 'create' ? 'POST' : operation === 'edit' ? 'PATCH' : 'DELETE',
        body: JSON.stringify({
          ...values, id: target?.id,
          ...(ownAccount ? { role: 'admin', status: 'active' } : {}),
        }),
      });
      dialog.current?.close();
      if (ownAccount && (values.password || values.email !== currentUser.email)) {
        window.dispatchEvent(new Event('session-expired'));
        return;
      }
      setNotice(operation === 'delete' ? 'Cuenta eliminada.' : 'Cuenta guardada.');
      if (operation === 'create') setOffset(0);
      if (activity?.id === target?.id) setActivity(null);
      setRevision(value => value + 1);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Ocurrió un error al actualizar la cuenta.');
    } finally {
      setSaving(false);
    }
  };

  const result = records.find(item => item.id === selected);
  const ownAccount = target?.id === currentUser.id;

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant pb-5">
        <h2 className="font-serif text-3xl font-bold text-primary">Gestión de cuentas</h2>
        <button type="button" className={primary} onClick={() => openEditor('create')}>Agregar cuenta</button>
      </header>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <div className="overflow-x-auto rounded-xl border border-outline-variant bg-surface-container-lowest">
        <table className="w-full min-w-[780px] text-left text-sm">
          <thead className="bg-surface-container text-on-surface-variant">
            <tr>{['Cuenta', 'Rol', 'Estado', 'Registro', 'Último ingreso', 'Acciones'].map(label => (
              <th scope="col" key={label} className="px-4 py-3 font-semibold">{label}</th>
            ))}</tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {users.map(user => (
              <tr key={user.id}>
                <td className="px-4 py-3"><strong className="block text-primary">{user.name}</strong>
                  {user.status !== 'deleted' && <span className="text-on-surface-variant">{user.email}</span>}</td>
                <td className="px-4 py-3">{user.role === 'admin' ? 'Administrador' : 'Usuario'}</td>
                <td className="px-4 py-3">{states[user.status]}</td>
                <td className="px-4 py-3">{displayDate(user.createdAt)}</td>
                <td className="px-4 py-3">{displayDate(user.lastLoginAt)}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={action} onClick={() => openActivity(user)}>Actividad ({user.predictionCount})</button>
                    {user.status !== 'deleted' && <button type="button" className={action}
                      onClick={() => openEditor('edit', user)}>Editar</button>}
                    {user.id !== currentUser.id && user.status !== 'deleted' && <button type="button" className={action}
                      onClick={() => openEditor('delete', user)}>Eliminar</button>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {loading && <p role="status" className="p-4">Cargando cuentas…</p>}
        {!loading && !users.length && <p className="p-4">No hay cuentas en esta página.</p>}
      </div>
      {(offset > 0 || hasMore) && <div className="flex gap-2">
        <button className={action} disabled={loading || offset === 0} onClick={() => setOffset(value => value - 50)}>Anterior</button>
        <button className={action} disabled={loading || !hasMore} onClick={() => setOffset(value => value + 50)}>Siguiente</button>
      </div>}

      {activity && <section className="space-y-4 rounded-xl border border-outline-variant p-4 sm:p-6">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-serif text-xl font-bold text-primary">Actividad de {activity.name}</h3>
          <button type="button" className={action} onClick={() => setActivity(null)}>Cerrar actividad</button>
        </header>
        {loadingHistory ? <p role="status">Cargando predicciones…</p> : result ? (
          <PredictionResults result={result} onBackToDashboard={() => setSelected(null)} backLabel="Actividad de la cuenta" />
        ) : (
          <>
            <HistoryList list={records} onSelect={setSelected} />
            {(historyOffset > 0 || hasHistory) && <div className="flex gap-2">
              <button className={action} disabled={historyOffset === 0} onClick={() => setHistoryOffset(value => value - 100)}>Anterior</button>
              <button className={action} disabled={!hasHistory} onClick={() => setHistoryOffset(value => value + 100)}>Siguiente</button>
            </div>}
          </>
        )}
      </section>}

      <dialog ref={dialog} className="fixed inset-0 m-auto max-h-[95dvh] w-[min(34rem,calc(100%-1.5rem))] overflow-y-auto
        rounded-xl border border-outline-variant bg-surface-container-lowest p-5 text-on-surface backdrop:bg-black/50"
        aria-labelledby="account-dialog-title" onCancel={(event) => { if (saving) event.preventDefault(); }}>
        <form key={editorVersion} onSubmit={save} className="space-y-4">
          <h3 id="account-dialog-title" className="font-serif text-2xl font-bold text-primary">
            {operation === 'create' ? 'Agregar cuenta' : operation === 'edit' ? 'Editar cuenta' : 'Eliminar cuenta'}
          </h3>
          {operation === 'delete' ? <p>Eliminarás el acceso de <strong>{target?.email}</strong>. Sus predicciones seguirán disponibles en el historial administrativo.</p> : (
            <>
              <label className="block space-y-1">Nombre<input name="name" className={field} required maxLength={100} defaultValue={target?.name} /></label>
              <label className="block space-y-1">Correo electrónico<input name="email" type="email" className={field}
                required maxLength={254} defaultValue={target?.email} /></label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block space-y-1">Rol<select name="role" className={field} disabled={ownAccount} defaultValue={target?.role || 'user'}>
                  <option value="user">Usuario</option><option value="admin">Administrador</option>
                </select></label>
                {operation === 'edit' && <label className="block space-y-1">Estado<select name="status" className={field}
                  disabled={ownAccount} defaultValue={target?.status}>
                  <option value="active">Activa</option><option value="suspended">Suspendida</option><option value="inactive">Desactivada</option>
                </select></label>}
              </div>
              <div className="space-y-1">
                <label htmlFor="account-password">{operation === 'create' ? 'Contraseña' : 'Nueva contraseña (opcional)'}</label>
                <PasswordInput id="account-password" name="password" className={field} minLength={15} maxLength={128}
                  required={operation === 'create'} autoComplete="new-password" visibilityLabel="nueva contraseña" />
              </div>
              <div className="space-y-1">
                <label htmlFor="account-confirmation">Confirmar contraseña</label>
                <PasswordInput id="account-confirmation" name="confirmation" className={field} maxLength={128}
                  required={operation === 'create'} autoComplete="new-password" visibilityLabel="confirmación de contraseña" />
              </div>
            </>
          )}
          <div className="space-y-1">
            <label htmlFor="account-admin-password">Tu contraseña de administrador</label>
            <PasswordInput id="account-admin-password" name="adminPassword" autoComplete="current-password"
              required className={field} visibilityLabel="contraseña de administrador" />
          </div>
          {formError && <p role="alert" className="font-semibold">{formError}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className={action} disabled={saving} onClick={() => dialog.current?.close()}>Cancelar</button>
            <button type="submit" className={primary} disabled={saving}>
              {saving ? 'Guardando…' : operation === 'delete' ? 'Eliminar cuenta' : 'Guardar cuenta'}
            </button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
