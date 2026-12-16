import React, { useState } from 'react';
import { requestJson } from '../../shared/http.js';
import { useLocationList } from '../../shared/LocationRegion.jsx';

export const cvEndpoint = '/api/auth/profile/cv';
export const maxCvBytes = 2 * 1024 * 1024;

export default function CandidateCvUpload() {
  const [reload, setReload] = useState(0);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const state = useLocationList(cvEndpoint + '?revision=' + reload, null);
  const current = state?.items?.document;

  async function change(form) {
    setBusy(true);
    setFeedback(null);
    try {
      await requestJson(cvEndpoint, form ? {
        method: 'PUT', headers: { 'Content-Type': 'application/pdf', 'X-File-Name': encodeURIComponent(file.name) }, body: file
      } : { method: 'DELETE' });
      setReload(value => value + 1);
      if (form) {
        form.reset();
        setFile(null);
      }
      setFeedback({ message: form ? 'CV tersimpan.' : 'CV dilepas dari profil.' });
    } catch (error) {
      setFeedback({ error: error.message });
    } finally {
      setBusy(false);
    }
  }

  return <section className="work-history">
    <h3>CV</h3>
    {state?.items?.enabled === false && <p>Penyimpanan dokumen belum tersedia.</p>}
    {current && <div className="account-actions">
      <a className="secondary" href={cvEndpoint + '/download'}>Unduh {current.filename}</a>
      <button className="secondary" disabled={busy} onClick={() => {
        if (window.confirm('Lepas CV dari profil? CV yang sudah dilampirkan pada lamaran terdahulu tetap tersedia untuk perekrut terkait.')) change(null);
      }}>Lepas dari profil</button>
    </div>}
    {state?.items?.enabled && <form className="application account-form" onSubmit={event => {
      event.preventDefault();
      if (file && file.size <= maxCvBytes) change(event.currentTarget);
    }}>
      <label>Unggah CV PDF (maksimal 2 MB)
        <input type="file" accept="application/pdf,.pdf" disabled={busy} onChange={event => setFile(event.target.files[0] ?? null)} />
      </label>
      <p>Pilih lampirkan CV saat mengirim lamaran agar perekrut perusahaan terkait bisa mengunduhnya.</p>
      <button className="primary" disabled={busy || !file || file.size > maxCvBytes}>Simpan CV</button>
      {file?.size > maxCvBytes && <p role="alert">Ukuran CV melebihi 2 MB.</p>}
    </form>}
    {(state?.error || feedback?.error) && <p role="alert">{state?.error || feedback.error}</p>}
    {feedback?.message && <p role="status">{feedback.message}</p>}
  </section>;
}
