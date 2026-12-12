import React, { useEffect, useRef, useState } from 'react';
import { LayoutDashboard, LogIn, LogOut, Plus, UserRound, X } from 'lucide-react';
import { roleLabels } from '../../shared/roles.js';
import { requestJson } from '../../shared/http.js';
import EmployerTypeField from '../employer/EmployerTypeField.jsx';

export default function AccountDialog({ user, initialSetup, onUserChange, onClose, onAddJob, onOpenProfile, onDashboard }) {
  const dialog = useRef(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [registering, setRegistering] = useState('');
  const [employerType, setEmployerType] = useState('company');
  const [registeredEmail, setRegisteredEmail] = useState('');
  const [setup, setSetup] = useState(initialSetup);
  const [setupEmail, setSetupEmail] = useState('');
  const [activatedEmail, setActivatedEmail] = useState('');

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  async function changeSession(event) {
    event.preventDefault();
    setPending(true);
    setError('');

    try {
      const fields = Object.fromEntries(new FormData(event.currentTarget));
      const response = user
        ? await fetch('/api/auth/session', { method: 'DELETE' })
        : await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(fields)
          });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        if (data?.setupRequired) {
          setSetupEmail(fields.email);
          setSetup(true);
        }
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

  async function activate(event) {
    event.preventDefault();
    setError('');
    const { email, temporaryPassword, password, confirmPassword } = Object.fromEntries(new FormData(event.currentTarget));
    if (password !== confirmPassword) return setError('Konfirmasi kata sandi harus sama.');

    setPending(true);
    try {
      const data = await requestJson('/api/auth/setup-employer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, temporaryPassword, password })
      });
      setActivatedEmail(data.email);
      setSetup(false);
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  async function register(event) {
    event.preventDefault();
    setError('');
    const { email, password, confirmPassword, employerType, name, industry } = Object.fromEntries(new FormData(event.currentTarget));
    if (password !== confirmPassword) {
      setError('Konfirmasi kata sandi harus sama.');
      return;
    }

    setPending(true);
    try {
      const data = await requestJson('/api/auth/register-' + registering, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, employerProfile: registering === 'employer' ? { employerType, name, industry } : undefined })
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

      <h2 id="account-title">{user ? 'Akun saya' : setup ? 'Aktifkan akun pemberi kerja' : registering ?
        'Daftar sebagai ' + (registering === 'job-seeker' ? 'pencari kerja' : 'pemberi kerja') : 'Masuk ke LowonganKerja1'}</h2>
      {setup && !user ? (
        <form key="employer-setup" className="application account-form" onSubmit={activate}>
          <label>Email perusahaan<input name="email" type="email" defaultValue={setupEmail} autoComplete="username" maxLength={254} required /></label>
          <label>Kata sandi sementara<input name="temporaryPassword" type="password" autoComplete="current-password" maxLength={256} required /></label>
          <label>Kata sandi baru (minimal 12 karakter)<input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={256} required /></label>
          <label>Konfirmasi kata sandi baru<input name="confirmPassword" type="password" autoComplete="new-password" minLength={12} maxLength={256} required /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="account-actions">
            <button className="primary" disabled={pending}>{pending ? 'Mengaktifkan…' : 'Aktifkan akun'}</button>
            <button className="secondary" type="button" disabled={pending} onClick={() => { setError(''); setSetup(false); }}>Kembali ke masuk</button>
          </div>
        </form>
      ) : registering ? (
        <form key="registration" className="application account-form" onSubmit={register}>
          <p>{registering === 'job-seeker' ? 'Setelah membuat akun, masuk untuk melamar dan mengisi profil.' :
            'Logo profil bisa diunggah setelah akun aktif.'}</p>
          {registering === 'employer' && <>
            <EmployerTypeField value={employerType} onChange={event => setEmployerType(event.target.value)} disabled={pending} />
            <label>{employerType === 'individual' ? 'Nama pemberi kerja' : 'Nama perusahaan'}
              <input name="name" maxLength={120} required disabled={pending} />
            </label>
            <label>Bidang usaha (opsional)<input name="industry" maxLength={120} disabled={pending} /></label>
          </>}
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
            {activatedEmail && <p className="success" role="status">Akun sudah aktif. Masuk dengan kata sandi baru.</p>}
            <label>Email<input name="email" type="email" autoComplete="username" maxLength={254} defaultValue={activatedEmail || registeredEmail || setupEmail} required /></label>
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
            <button className="secondary" type="button" disabled={pending} onClick={() => { setError(''); setSetup(true); }}>Aktifkan akun pemberi kerja</button>
            <button className="secondary" type="button" disabled={pending} onClick={() => showRegistration('job-seeker')}>Daftar sebagai pencari kerja</button>
            <button className="secondary" type="button" disabled={pending} onClick={() => showRegistration('employer')}>Daftar sebagai pemberi kerja</button>
          </div>
        )}
      </form>}
    </dialog>
  );
}
