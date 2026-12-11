import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { requestJson } from '../../shared/http.js';
import { companyPermissions, membershipLabels, PermissionOptions } from '../../shared/permissions.jsx';

function MemberPermissions({ endpoint, member, onSaved }) {
  const [permissions, setPermissions] = useState(member.permissions);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function save(event) {
    event.preventDefault();
    setPending(true);
    setError('');
    setNotice('');
    try {
      const data = await requestJson(endpoint + '/' + member.id + '/permissions', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ permissions })
      });
      onSaved(member.id, data.permissions);
      setPermissions(data.permissions);
      setNotice('Izin anggota disimpan.');
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  return <form className="member-permissions" onSubmit={save}>
    <fieldset className="access-editor" disabled={pending}>
      <PermissionOptions options={companyPermissions} selected={permissions} onChange={next => {
        setNotice('');
        setPermissions(next);
      }} />
      <button className="secondary">Simpan izin anggota</button>
    </fieldset>
    {notice && <p className="success" role="status">{notice}</p>}
    {error && <p role="alert">{error}</p>}
  </form>;
}

export default function CompanyTeam({ companyId, members, onMembersChange }) {
  const [email, setEmail] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const endpoint = '/api/auth/employer/companies/' + companyId + '/members';

  async function add(event) {
    event.preventDefault();
    setPending(true);
    setError('');
    setStatus('');
    try {
      const { member } = await requestJson(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      onMembersChange(current => [...current, member]);
      setEmail('');
      setStatus('Anggota ditambahkan dan menunggu aktivasi Super Admin.');
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  async function remove(member) {
    setPending(true);
    setError('');
    setStatus('');
    try {
      const response = await fetch(endpoint + '/' + member.id, { method: 'DELETE' });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || 'Anggota tim belum bisa dikeluarkan.');
      }
      onMembersChange(current => current.filter(item => item.id !== member.id));
      setStatus('Anggota tim dikeluarkan.');
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="company-team" aria-labelledby="company-team-title">
      <h3 id="company-team-title">Tim perusahaan</h3>
      <ul>
        {members.map(member => <li key={member.id}>
          <div><strong>{member.email}</strong><span>{member.role === 'owner' ? 'Kepala tim' : 'Anggota'} · {membershipLabels[member.status]}</span></div>
          {member.role === 'member' && <button className="save-icon" type="button" disabled={pending}
            aria-label={'Keluarkan ' + member.email} onClick={() => remove(member)}><Trash2 size={16} /></button>}
          {member.role === 'member' && <MemberPermissions endpoint={endpoint} member={member} onSaved={(id, permissions) => {
            onMembersChange(current => current.map(item => item.id === id ? { ...item, permissions } : item));
          }} />}
        </li>)}
      </ul>
      <form className="application" onSubmit={add}>
        <label>Email pemberi kerja<input type="email" value={email} onChange={event => setEmail(event.target.value)}
          maxLength={254} required disabled={pending} /></label>
        <p>Pilih izin untuk tiap anggota. Izin berlaku setelah Super Admin mengaktifkan keanggotaannya.</p>
        <button className="secondary" disabled={pending}><Plus size={16} /> Tambah anggota</button>
        {error && <p className="error" role="alert">{error}</p>}
        {status && <p className="success" role="status">{status}</p>}
      </form>
    </section>
  );
}
