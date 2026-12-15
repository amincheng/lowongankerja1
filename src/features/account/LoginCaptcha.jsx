import React, { useEffect, useId, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { requestJson } from '../../shared/http.js';

export default function LoginCaptcha({ pending, onReady }) {
  const inputId = useId();
  const [challenge, setChallenge] = useState(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    requestJson('/api/auth/captcha', { signal: controller.signal }).then(data => {
      if (controller.signal.aborted) return;
      setChallenge(data);
      onReady(true);
    }).catch(error => {
      if (!controller.signal.aborted) setError(error.message);
    });
    return () => controller.abort();
  }, [revision, onReady]);

  function refresh() {
    setChallenge(null);
    setError('');
    onReady(false);
    setRevision(value => value + 1);
  }

  return <div className="login-captcha">
    <label htmlFor={inputId}>Masukkan 5 angka pada gambar</label>
    <div className="account-actions">
      {challenge ? <img width="174" height="54" src={challenge.image} alt="Gambar CAPTCHA berisi lima angka" /> :
        error ? <p role="alert" className="error">{error}</p> : <p role="status">Memuat CAPTCHA…</p>}
      <button className="secondary" type="button" disabled={pending || (!challenge && !error)} onClick={refresh}>
        <RefreshCw size={15} /> Ganti gambar
      </button>
    </div>
    <input type="hidden" name="captchaId" value={challenge?.captchaId ?? ''} />
    <input key={challenge?.captchaId} id={inputId} name="captchaAnswer" inputMode="numeric" autoComplete="off"
      required pattern="[0-9]{5}" maxLength={5} placeholder="5 angka" disabled={!challenge || pending} />
  </div>;
}
