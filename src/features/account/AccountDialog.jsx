import React, { useEffect, useRef, useState } from 'react';
import { LayoutDashboard, LogIn, LogOut, Plus, UserRound, X } from 'lucide-react';
import { roleLabels } from '../../shared/roles.js';
import { requestJson } from '../../shared/http.js';
import LoginCaptcha from './LoginCaptcha.jsx';
import EmployerTypeField from '../employer/EmployerTypeField.jsx';

export default function AccountDialog({ user, initialSetup, initialEmployerRegistration, initialLoginEmail, onUserChange, onClose, onAddJob, onOpenProfile, onDashboard }) {
  const dialog = useRef(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [registering, setRegistering] = useState(initialEmployerRegistration ? 'employer' : '');
  const [employerType, setEmployerType] = useState('company');
  const [captchaReady, setCaptchaReady] = useState(false);
  const [captchaVersion, setCaptchaVersion] = useState(0);
  const [registeredEmail, setRegisteredEmail] = useState('');
  const [token, setToken] = useState(() => window.location.hash.match(/^#aktivasi=(.*)$/)?.[1]);
  const [delivery, setDelivery] = useState('');
  const [setup, setSetup] = useState(initialSetup);
  const [setupEmail, setSetupEmail] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState('');
  const [activatedEmail, setActivatedEmail] = useState('');
  const [approvalPending, setApprovalPending] = useState(false);

  useEffect(() => {
    if (window.location.hash.startsWith('#aktivasi=')) {
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    }
    dialog.current.showModal();
  }, []);

  function showDelivery(data) {
    setRegisteredEmail(data.email);
    setDelivery(data.activation === 'admin' ? 'admin' : data.sent ? 'sent' : 'failed');
  }

  async function confirmEmail() {
    setPending(true);
    setError('');
    try {
      const data = await requestJson('/api/auth/activate-email', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token })
      });
      setActivatedEmail(data.email);
      setApprovalPending(Boolean(data.adminApprovalRequired));
      setToken(undefined);
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  async function changeSession(event) {
    event.preventDefault();
    if (pending || (!user && !captchaReady)) return;
    setPending(true);
    setError('');

    try {
      const fields = Object.fromEntries(new FormData(event.currentTarget));
      const resend = event.nativeEvent.submitter?.value === 'resend';
      const response = user
        ? await fetch('/api/auth/session', { method: 'DELETE' })
        : await fetch(resend ? '/api/auth/resend-activation' : '/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(fields)
          });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        if (data?.activationRequired) {
          setRegisteredEmail(fields.email);
          setDelivery('pending');
        }
        if (data?.setupRequired) {
          setSetupEmail(fields.email);
          setSetup(true);
        }
        setError(data?.error || 'Terjadi gangguan. Coba lagi.');
        return;
      }

      if (resend) return showDelivery(await response.json());
      onUserChange(user ? null : (await response.json()).user);
      dialog.current?.close();
    } catch {
      setError('Koneksi gagal. Coba lagi.');
    } finally {
      if (!user) {
        setCaptchaReady(false);
        setCaptchaVersion(value => value + 1);
      }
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
      setApprovalPending(false);
      setSetup(false);
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  async function changePassword(event) {
    event.preventDefault();
    if (pending) return;
    setError('');
    const { currentPassword, password, confirmPassword } = Object.fromEntries(new FormData(event.currentTarget));
    if (password !== confirmPassword) return setError('Konfirmasi kata sandi harus sama.');
    setPending(true);
    try {
      const { message } = await requestJson('/api/auth/password', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ currentPassword, password })
      });
      setPasswordNotice(message);
      setChangingPassword(false);
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  async function register(event) {
    event.preventDefault();
    if (pending || !captchaReady) return;
    setError('');
    const { email, password, confirmPassword, employerType, name, industry, captchaId, captchaAnswer } = Object.fromEntries(new FormData(event.currentTarget));
    if (password !== confirmPassword) {
      setError('Konfirmasi kata sandi harus sama.');
      return;
    }

    setPending(true);
    try {
      const data = await requestJson('/api/auth/register-' + registering, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, captchaId, captchaAnswer, employerProfile: registering === 'employer' ? { employerType, name, industry } : undefined })
      });
      showDelivery(data);
      setRegistering('');
    } catch (error) {
      setError(error.message);
    } finally {
      setCaptchaReady(false);
      setCaptchaVersion(value => value + 1);
      setPending(false);
    }
  }

  function showRegistration(value) {
    setError('');
    setDelivery('');
    setRegisteredEmail('');
    setActivatedEmail('');
    setApprovalPending(false);
    setCaptchaReady(false);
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

      <h2 id="account-title">{token !== undefined ? 'Konfirmasi Email' : user ? (changingPassword ? 'Ganti Kata Sandi' : 'Akun Saya') : setup ? 'Aktifkan Akun Pemberi Kerja' : registering ?
        'Daftar sebagai ' + (registering === 'job-seeker' ? 'Pencari Kerja' : 'Pemberi Kerja') : 'Masuk ke Lowongan1'}</h2>
      {token !== undefined ? (
        <div className="application account-form">
          <p>Jika Anda mendaftar di Lowongan1, konfirmasikan alamat email Anda untuk mengaktifkan akun.</p>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="primary" disabled={pending} onClick={confirmEmail}>Aktifkan akun</button>
          <button className="secondary" disabled={pending} onClick={() => { setToken(undefined); setError(''); }}>Kembali ke akun</button>
        </div>
      ) : changingPassword && user?.role === 'employer' ? (
        <form key="change-password" className="application account-form" onSubmit={changePassword}>
          <label>Kata sandi saat ini
            <input name="currentPassword" type="password" autoComplete="current-password" maxLength={256} disabled={pending} required />
          </label>
          <label>Kata sandi baru (minimal 6 karakter)
            <input name="password" type="password" autoComplete="new-password" minLength={6} maxLength={256} disabled={pending} required />
          </label>
          <label>Konfirmasi kata sandi baru
            <input name="confirmPassword" type="password" autoComplete="new-password" minLength={6} maxLength={256} disabled={pending} required />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="account-actions">
            <button className="primary" disabled={pending}>{pending ? 'Menyimpan…' : 'Simpan Kata Sandi'}</button>
            <button className="secondary" type="button" disabled={pending}
              onClick={() => { setChangingPassword(false); setError(''); }}>Kembali ke Akun</button>
          </div>
        </form>
      ) : setup && !user ? (
        <form key="employer-setup" className="application account-form" onSubmit={activate}>
          <label>Email perusahaan<input name="email" type="email" defaultValue={setupEmail} autoComplete="username" maxLength={254} required /></label>
          <label>Kata sandi sementara<input name="temporaryPassword" type="password" autoComplete="current-password" maxLength={256} required /></label>
          <label>Kata sandi baru (minimal 6 karakter)<input name="password" type="password" autoComplete="new-password" minLength={6} maxLength={256} required /></label>
          <label>Konfirmasi kata sandi baru<input name="confirmPassword" type="password" autoComplete="new-password" minLength={6} maxLength={256} required /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="account-actions">
            <button className="primary" disabled={pending}>{pending ? 'Mengaktifkan…' : 'Aktifkan akun'}</button>
            <button className="secondary" type="button" disabled={pending} onClick={() => { setError(''); setSetup(false); }}>Kembali ke masuk</button>
          </div>
        </form>
      ) : registering ? (
        <form key="registration" className="application account-form" onSubmit={register}>
          <p>{registering === 'job-seeker' ? 'Setelah akun aktif, Anda bisa masuk untuk melamar dan mengisi profil.' :
            'Akun dengan email perusahaan langsung aktif setelah verifikasi. Email pribadi memerlukan persetujuan pengelola setelah verifikasi.'}</p>
          {registering === 'employer' && <>
            <EmployerTypeField value={employerType} onChange={event => setEmployerType(event.target.value)} disabled={pending} />
            <label>{employerType === 'individual' ? 'Nama pemberi kerja' : 'Nama perusahaan'}
              <input name="name" maxLength={120} required disabled={pending} />
            </label>
            <label>Bidang usaha (opsional)<input name="industry" maxLength={120} disabled={pending} /></label>
          </>}
          <label>Email<input name="email" type="email" autoComplete="username" maxLength={254} required disabled={pending} /></label>
          <label>Kata sandi (minimal 6 karakter)<input name="password" type="password" autoComplete="new-password" minLength={6} maxLength={256} required disabled={pending} /></label>
          <label>Konfirmasi kata sandi<input name="confirmPassword" type="password" autoComplete="new-password" minLength={6} maxLength={256} required disabled={pending} /></label>
          <LoginCaptcha key={captchaVersion} pending={pending} onReady={setCaptchaReady} />
          {error && <p className="error" role="alert">{error}</p>}
          <div className="account-actions">
            <button className="primary" disabled={pending || !captchaReady}>{pending ? 'Membuat akun…' : 'Buat akun'}</button>
            <button className="secondary" type="button" disabled={pending} onClick={() => showRegistration('')}>Kembali ke masuk</button>
          </div>
        </form>
      ) : <form key="session" className="application account-form" onSubmit={changeSession}>
        {user && passwordNotice && <p className="success" role="status">{passwordNotice}</p>}
        {activatedEmail && <p className="success" role="status">{approvalPending ?
          'Email ' + activatedEmail + ' sudah terverifikasi. Akun menunggu persetujuan pengelola situs.' :
          'Akun ' + activatedEmail + ' sudah aktif.' + (!user ? ' Silakan masuk.' : '')}</p>}
        {user ? (
          <div className="account-identity">
            <strong>{user.email}</strong>
            <div className="tags"><span>{roleLabels[user.role]}</span></div>
          </div>
        ) : (
          <>
            {delivery === 'sent' && <p className="success" role="status">Periksa email dari admin@lowongan1.com di {registeredEmail}, termasuk folder spam. Tautan aktivasi berlaku 24 jam.</p>}
            {delivery === 'failed' && <p className="error" role="alert">Akun tersimpan, tetapi email aktivasi gagal dikirim. Coba kirim ulang setelah satu menit.</p>}
            {delivery === 'admin' && <p role="status">Akun {registeredEmail} sudah terdaftar dan sedang menunggu aktivasi oleh pengelola situs.</p>}
            {delivery && delivery !== 'admin' && <p>Untuk mengirim ulang tautan, isi email dan kata sandi pendaftaran.</p>}
            <label>Email<input name="email" type="email" autoComplete="username" maxLength={254}
              defaultValue={activatedEmail || registeredEmail || setupEmail || initialLoginEmail} required /></label>
            <label>Kata sandi<input name="password" type="password" autoComplete="current-password" maxLength={256} required /></label>
            <LoginCaptcha key={captchaVersion} pending={pending} onReady={setCaptchaReady} />
          </>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        {user ? (
          <div className="account-actions">
            <button className="secondary" type="button" disabled={pending} onClick={onDashboard}><LayoutDashboard size={17} /> Dashboard</button>
            {user.role === 'employer' && <button className="primary" type="button" disabled={pending} onClick={onAddJob}><Plus size={17} /> Pasang Lowongan</button>}
            {user.role === 'employer' && <button className="secondary" type="button" disabled={pending}
              onClick={() => { setError(''); setPasswordNotice(''); setChangingPassword(true); }}>Ganti Kata Sandi</button>}
            {user.role === 'job_seeker' && <button className="primary" type="button" disabled={pending} onClick={onOpenProfile}><UserRound size={17} /> Data Diri &amp; Skill</button>}
            <button className="secondary" disabled={pending}>{pending ? 'Keluar…' : 'Keluar'} <LogOut size={17} /></button>
          </div>
        ) : (
          <div className="account-actions">
            <button className="primary" disabled={pending || !captchaReady}>{pending ? 'Masuk…' : 'Masuk'} <LogIn size={17} /></button>
            {delivery && delivery !== 'admin' && <button className="secondary" type="submit" value="resend" disabled={pending || !captchaReady}>Kirim ulang email aktivasi</button>}
            <button className="secondary" type="button" disabled={pending} onClick={() => { setError(''); setDelivery(''); setCaptchaReady(false); setSetup(true); }}>Aktifkan akun pemberi kerja</button>
            <button className="secondary" type="button" disabled={pending} onClick={() => showRegistration('job-seeker')}>Daftar sebagai pencari kerja</button>
            <button className="secondary" type="button" disabled={pending} onClick={() => showRegistration('employer')}>Daftar sebagai pemberi kerja</button>
          </div>
        )}
      </form>}
    </dialog>
  );
}
