import React, { useEffect, useRef, useState } from 'react';
import { LayoutDashboard, LogIn, LogOut, Plus, UserRound, X } from 'lucide-react';
import { roleLabels } from '../../shared/roles.js';
import { requestJson } from '../../shared/http.js';

export default function AccountDialog({ user, onUserChange, onClose, onAddJob, onOpenProfile, onDashboard }) {
  const dialog = useRef(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [registering, setRegistering] = useState('');
  const [registeredEmail, setRegisteredEmail] = useState('');

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  async function changeSession(event) {
    event.preventDefault();
    setPending(true);
    setError('');

    try {
      const response = user
        ? await fetch('/api/auth/session', { method: 'DELETE' })
        : await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget)))
          });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        setError(data?.error || 'Terjadi gangguan. Coba lagi.');
        return;
      }

      onUserChange(user ? null : (await response.json()).user);
      dialog.current?.close();
    } catch {
      setError('Koneksi gagal. Coba lagi.');
    } finally {
      setPending(false);
    }
  }

  async function register(event) {
    event.preventDefault();
    setError('');
    const { email, password, confirmPassword } = Object.fromEntries(new FormData(event.currentTarget));
    if (password !== confirmPassword) {
      setError('Konfirmasi kata sandi harus sama.');
      return;
    }

    setPending(true);
    try {
      const data = await requestJson('/api/auth/register-' + registering, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      setRegisteredEmail(data.email);
      setRegistering('');
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  function showRegistration(value) {
    setError('');
    setRegistering(value);
  }

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="account-title">
      <div className="dialog-heading">
        <span className="company-logo"><UserRound size={24} /></span>
        <button className="save-icon" type="button" onClick={() => dialog.current.close()} aria-label="Tutup akun">
          <X size={20} />
        </button>
      </div>

      <h2 id="account-title">{user ? 'Akun saya' : registering ?
        'Daftar sebagai ' + (registering === 'job-seeker' ? 'pencari kerja' : 'pemberi kerja') : 'Masuk ke LowonganKerja1'}</h2>
      {registering ? (
        <form key="registration" className="application account-form" onSubmit={register}>
          <p>{registering === 'job-seeker' ? 'Setelah membuat akun, masuk untuk melamar dan mengisi profil.' :
            'Profil perusahaan bisa dilengkapi setelah akun dibuat.'}</p>
          <label>Email<input name="email" type="email" autoComplete="username" maxLength={254} required disabled={pending} /></label>
          <label>Kata sandi (minimal 12 karakter)<input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={256} required disabled={pending} /></label>
          <label>Konfirmasi kata sandi<input name="confirmPassword" type="password" autoComplete="new-password" minLength={12} maxLength={256} required disabled={pending} /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="account-actions">
            <button className="primary" disabled={pending}>{pending ? 'Membuat akun…' : 'Buat akun'}</button>
            <button className="secondary" type="button" disabled={pending} onClick={() => showRegistration('')}>Kembali ke masuk</button>
          </div>
        </form>
      ) : <form key="session" className="application account-form" onSubmit={changeSession}>
        {user ? (
          <div className="account-identity">
            <strong>{user.email}</strong>
            <div className="tags"><span>{roleLabels[user.role]}</span></div>
          </div>
        ) : (
          <>
            {registeredEmail && <p className="success" role="status">Akun sudah dibuat dan menunggu aktivasi oleh pengelola situs.</p>}
            <label>Email<input name="email" type="email" autoComplete="username" maxLength={254} defaultValue={registeredEmail} required /></label>
            <label>Kata sandi<input name="password" type="password" autoComplete="current-password" maxLength={256} required /></label>
          </>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        {user ? (
          <div className="account-actions">
            <button className="secondary" type="button" disabled={pending} onClick={onDashboard}><LayoutDashboard size={17} /> Dashboard</button>
            {user.role === 'employer' && <button className="primary" type="button" disabled={pending} onClick={onAddJob}><Plus size={17} /> Pasang lowongan</button>}
            {user.role === 'job_seeker' && <button className="primary" type="button" disabled={pending} onClick={onOpenProfile}><UserRound size={17} /> Data diri &amp; skill</button>}
            <button className="secondary" disabled={pending}>{pending ? 'Keluar…' : 'Keluar'} <LogOut size={17} /></button>
          </div>
        ) : (
          <div className="account-actions">
            <button className="primary" disabled={pending}>{pending ? 'Masuk…' : 'Masuk'} <LogIn size={17} /></button>
            <button className="secondary" type="button" disabled={pending} onClick={() => showRegistration('job-seeker')}>Daftar sebagai pencari kerja</button>
            <button className="secondary" type="button" disabled={pending} onClick={() => showRegistration('employer')}>Daftar sebagai pemberi kerja</button>
          </div>
        )}
      </form>}
    </dialog>
  );
}
