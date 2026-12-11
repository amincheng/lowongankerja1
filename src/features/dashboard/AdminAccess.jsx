import React, { useEffect, useState } from 'react';
import { requestJson } from '../../shared/http.js';
import { membershipLabels, PermissionOptions, supportPermissions } from '../../shared/permissions.jsx';

const base = '/api/auth/admin/access';

function SupportAccessForm({ user }) {
  const [permissions, setPermissions] = useState(user.permissions);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function save(event) {
    event.preventDefault();
    setPending(true);
    setError('');
    setNotice('');
    try {
      const data = await requestJson(base + '/support/' + user.id, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ permissions })
      });
      setPermissions(data.permissions);
      setNotice('Izin User Support disimpan.');
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  return <form className="admin-support-form" onSubmit={save}>
    <h3>{user.email}</h3>
    <fieldset className="access-editor" disabled={pending}>
      <PermissionOptions options={supportPermissions} selected={permissions} onChange={next => {
        setNotice('');
        setPermissions(next);
      }} />
      <button className="secondary">Simpan izin support</button>
    </fieldset>
    {error && <p role="alert">{error}</p>}
    {notice && <p className="success" role="status">{notice}</p>}
  </form>;
}

function SupportAccess({ onUpdated }) {
  const [users, setUsers] = useState(null);
  const [error, setError] = useState('');
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    requestJson(base + '/support', { signal: controller.signal })
      .then(data => setUsers(data.users))
      .catch(error => {
        if (!controller.signal.aborted) setError(error.message);
      });
    return () => controller.abort();
  }, []);

  async function createAccount(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const credentials = Object.fromEntries(new FormData(form));
    setCreating(true);
    setCreateError('');
    try {
      const { user } = await requestJson(base + '/support', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(credentials)
      });
      setUsers(previous => [...(previous ?? []), user].sort((left, right) => left.email.localeCompare(right.email)));
      form.reset();
      onUpdated();
    } catch (error) {
      setCreateError(error.message);
    } finally {
      setCreating(false);
    }
  }

  return <section className="dashboard-panel">
    <h2>Izin User Support</h2>
    {users && <details className="support-create">
      <summary>Tambah akun User Support</summary>
      <form className="application account-form" onSubmit={createAccount}>
        <label>Email User Support<input name="email" type="email" autoComplete="off" maxLength={254} required /></label>
        <label>Kata sandi awal<input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={256} required /></label>
        <button className="primary" disabled={creating}>{creating ? 'Membuat akun…' : 'Buat akun support'}</button>
        {createError && <p role="alert">{createError}</p>}
      </form>
    </details>}
    {error ? <p role="alert">{error}</p> : !users ? <p role="status">Memuat tim support…</p> : users.length
      ? users.map(user => <SupportAccessForm key={user.id} user={user} />)
      : <p>Belum ada akun User Support.</p>}
  </section>;
}

function MembershipAccess() {
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ q: '', status: '', offset: 0 });
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setLoadError('');
    requestJson(base + '/memberships?' + new URLSearchParams(filters), { signal: controller.signal })
      .then(setData)
      .catch(error => {
        if (!controller.signal.aborted) setLoadError(error.message);
      });
    return () => controller.abort();
  }, [filters, revision]);

  async function changeStatus(membership) {
    setPending(true);
    setError('');
    setNotice('');
    const status = membership.status === 'active' ? 'inactive' : 'active';
    try {
      await requestJson(base + '/memberships/' + membership.companyId + '/' + membership.userId, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status })
      });
      setNotice(status === 'active' ? 'Keanggotaan diaktifkan.' : 'Keanggotaan dinonaktifkan.');
      setRevision(value => value + 1);
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  return <section className="dashboard-panel">
    <h2>Keanggotaan perusahaan</h2>
    <form className="application membership-filters" onSubmit={event => {
      event.preventDefault();
      setFilters(previous => ({ ...previous, q: search, offset: 0 }));
    }}>
      <label>Cari perusahaan atau email<input type="search" value={search} onChange={event => setSearch(event.target.value)} maxLength={120} /></label>
      <label><span>Status keanggotaan</span>
        <select aria-label="Status keanggotaan" value={filters.status} onChange={event => {
          setFilters(previous => ({ ...previous, status: event.target.value, offset: 0 }));
        }}>
          <option value="">Semua status</option>
          {Object.entries(membershipLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <button className="secondary">Cari keanggotaan</button>
    </form>
    {notice && <p className="success" role="status">{notice}</p>}
    {error && <p role="alert">{error}</p>}
    {loadError ? <p role="alert">{loadError}</p> : !data ? <p role="status">Memuat keanggotaan…</p> : (
      <>
        {data.memberships.length ? <div className="dashboard-table">
          <table>
            <thead><tr><th scope="col">Perusahaan dan akun</th><th scope="col">Peran</th><th scope="col">Status</th><th scope="col">Tindakan</th></tr></thead>
            <tbody>{data.memberships.map(membership => (
              <tr key={membership.companyId + ':' + membership.userId}>
                <th scope="row">{membership.company || 'Profil belum bernama'}<span>{membership.email}</span></th>
                <td>{membership.role === 'owner' ? 'Kepala tim' : 'Anggota'}</td>
                <td>{membershipLabels[membership.status]}</td>
                <td><button className="secondary" disabled={pending}
                  onClick={() => changeStatus(membership)}>{membership.status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}</button></td>
              </tr>
            ))}</tbody>
          </table>
        </div> : <p>Keanggotaan tidak ditemukan.</p>}
        {(filters.offset > 0 || data.hasNext) && <div className="membership-pages">
          <button className="secondary" disabled={!filters.offset} onClick={() => setFilters(previous => ({ ...previous, offset: previous.offset - 25 }))}>Sebelumnya</button>
          <button className="secondary" disabled={!data.hasNext} onClick={() => setFilters(previous => ({ ...previous, offset: previous.offset + 25 }))}>Berikutnya</button>
        </div>}
      </>
    )}
  </section>;
}

export default function AdminAccess({ onUpdated }) {
  return <><MembershipAccess /><SupportAccess onUpdated={onUpdated} /></>;
}
