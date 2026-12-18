import React, { useEffect, useState } from 'react';
import { requestJson } from '../../shared/http.js';
import { wibDate } from '../../shared/wibDate.js';
import { roleLabels } from '../../shared/roles.js';

export default function AdminAccounts({ onChat, accountsRevision, onAccountUpdated, initialRole = '' }) {
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [role, setRole] = useState(initialRole);
  const [archived, setArchived] = useState(false);
  const [cursor, setCursor] = useState(null);
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState([]);
  const [all, setAll] = useState(false);
  const [through, setThrough] = useState('');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ q, role, archived: archived ? '1' : '0' });
    if (cursor) params.set('before', cursor);
    requestJson('/api/auth/admin/access/users?' + params, { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setData(result); })
      .catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, [q, role, archived, cursor, revision, accountsRevision]);

  async function changeStatus(user) {
    if (user.active && !window.confirm('Nonaktifkan akun ' + user.email + ' dan akhiri semua sesinya?')) return;
    setPending(true);
    setError('');
    setMessage('');
    try {
      await requestJson('/api/auth/admin/access/users/' + user.id + '/status', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ active: !user.active })
      });
      setMessage(user.active ? 'Akun dinonaktifkan.' : 'Akun diaktifkan.');
      setRevision(value => value + 1);
      onAccountUpdated?.();
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  async function changeAccount(user, deleting) {
    const confirmEmail = deleting ? window.prompt(
      'Penghapusan ini permanen. Profil, lamaran, chat, iklan Cari Kerja, dan perusahaan tanpa anggota lain milik akun ikut dihapus. Ketik ' +
      user.email + ' untuk melanjutkan.'
    ) : null;
    if (deleting && confirmEmail?.trim().toLowerCase() !== user.email) {
      if (confirmEmail !== null) setError('Email konfirmasi tidak cocok.');
      return;
    }
    setPending(true);
    setError('');
    setMessage('');
    try {
      const url = '/api/auth/admin/access/users/' + user.id;
      const result = await (deleting ? requestJson(url, {
        method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirmEmail })
      }) : requestJson(url + '/chat-status', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ enabled: !user.chatEnabled })
      }));
      if (deleting) {
        setSelected(previous => previous.filter(item => item.id !== user.id));
        setCursor(null);
      }
      setMessage(deleting ? 'Akun dan data terkait dihapus permanen.' + (result.filesQueued ? ' Berkas R2 sedang diproses untuk dihapus.' : '') :
        user.chatEnabled ? 'Chat dinonaktifkan.' : 'Chat diaktifkan kembali.');
      setRevision(value => value + 1);
      onAccountUpdated?.();
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  async function purge(event) {
    event.preventDefault();
    const scope = all ? 'semua pengguna' : selected.length + ' pengguna terpilih';
    if (!window.confirm('Hapus permanen chat ' + scope + ' sampai ' + through + ' (WIB)?')) return;
    setPending(true);
    setError('');
    setMessage('');
    try {
      const { deleted } = await requestJson('/api/auth/admin/chat/messages', {
        method: 'DELETE', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ through, userIds: all ? null : selected.map(user => user.id), confirmAll: all })
      });
      setMessage(deleted + ' pesan dihapus.');
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  return <section className="dashboard-panel">
    <h2>Akun Pengguna dan Moderasi Chat</h2>
    <form className="application" onSubmit={event => {
      event.preventDefault();
      setCursor(null);
      setQ(search);
      setRevision(value => value + 1);
    }}>
      <div className="form-columns">
        <label>Cari email<input type="search" value={search} maxLength={120} onChange={event => setSearch(event.target.value)} /></label>
        <label>Peran<select value={role} onChange={event => { setRole(event.target.value); setCursor(null); }}>
          <option value="">Semua peran</option>
          {Object.entries(roleLabels).map(([key, value]) => <option key={key} value={key}>{value}</option>)}
        </select></label>
        <label>Arsip akun<select value={String(archived)} onChange={event => { setArchived(event.target.value === 'true'); setCursor(null); }}>
          <option value="false">Akun biasa</option>
          <option value="true">Akun terarsip</option>
        </select></label>
      </div>
      <button className="secondary">Cari akun</button>
    </form>
    {data?.users.length ? <div className="dashboard-table"><table>
      <thead><tr><th scope="col">Pilih untuk hapus chat</th><th scope="col">Email</th><th scope="col">Peran</th><th scope="col">Status</th><th scope="col">Daftar</th><th scope="col">Aktivasi</th><th scope="col">Tindakan</th></tr></thead>
      <tbody>{data.users.map(user => <tr key={user.id}>
        <td><input type="checkbox" aria-label={'Pilih ' + user.email} checked={selected.some(item => item.id === user.id)}
          disabled={all || pending || (!selected.some(item => item.id === user.id) && selected.length >= 100)} onChange={event => {
            setSelected(previous => event.target.checked ? [...previous, { id: user.id, email: user.email }] :
              previous.filter(item => item.id !== user.id));
          }} /></td>
        <th scope="row">{user.email}</th><td>{roleLabels[user.role]}</td>
        <td>{user.archived ? 'Terarsip' : user.emailPending ? 'Menunggu verifikasi email' : user.activationPending ? 'Menunggu aktivasi' : user.active ? 'Aktif' : 'Nonaktif'}
          {user.chatEnabled === false && <span>Chat nonaktif</span>}</td>
        <td>{wibDate(user.registeredAt)}</td><td>{wibDate(user.activatedAt)}</td>
        <td><div className="account-actions">
          {!user.archived && <button className="secondary" type="button" disabled={pending || user.emailPending || (user.isSelf && user.active)} onClick={() => changeStatus(user)}>
            {user.active ? 'Nonaktifkan akun' : 'Aktifkan akun'}
          </button>}
          {!user.archived && ['employer', 'job_seeker'].includes(user.role) && <button className="secondary" type="button" disabled={pending}
            onClick={() => changeAccount(user, false)}>{user.chatEnabled ? 'Matikan chat' : 'Aktifkan chat'}</button>}
          {!user.isSelf && <button className="secondary master-delete" type="button" disabled={pending}
            onClick={() => changeAccount(user, true)}>Hapus permanen</button>}
        </div></td>
      </tr>)}</tbody>
    </table></div> : data && <p>Tidak ada akun yang cocok.</p>}
    <div className="account-actions">
      {cursor && <button className="secondary" onClick={() => setCursor(null)}>Halaman pertama</button>}
      {data?.next && <button className="secondary" onClick={() => setCursor(data.next)}>Berikutnya</button>}
      <button className="secondary" onClick={() => onChat()}>Lihat percakapan pengguna</button>
    </div>
    <form className="application account-form" onSubmit={purge}>
      <h3>Hapus Riwayat Chat</h3>
      <div className="form-columns">
        <label>Pengguna<select value={all ? 'all' : 'selected'} onChange={event => setAll(event.target.value === 'all')}>
          <option value="selected">Pengguna terpilih ({selected.length})</option>
          <option value="all">Semua pengguna</option>
        </select></label>
        <label>Sampai tanggal (WIB)<input type="date" value={through} onChange={event => setThrough(event.target.value)} required /></label>
      </div>
      {!all && selected.length > 0 && <div className="account-actions">
        {selected.map(user => <button className="secondary" key={user.id} type="button" disabled={pending}
          aria-label={'Batalkan pilihan ' + user.email}
          onClick={() => setSelected(previous => previous.filter(item => item.id !== user.id))}>{user.email} ×</button>)}
      </div>}
      <button className="secondary" disabled={pending || !through || (!all && !selected.length)}>Hapus pesan</button>
    </form>
    {error && <p className="error" role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
  </section>;
}
