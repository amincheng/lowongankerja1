import React, { useState } from 'react';
import { requestJson } from '../../shared/http.js';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import CandidatePortrait from './CandidatePortrait.jsx';

const endpoint = '/api/auth/profile/photo';
const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];

export default function CandidatePhotoUpload() {
  const [revision, setRevision] = useState(0);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const result = useLocationList(endpoint + '?refresh=' + revision, null);
  const photo = result?.items;

  async function change(options, message) {
    setPending(true);
    setFeedback(null);
    try {
      await requestJson(endpoint, options);
      setRevision(previous => previous + 1);
      setFeedback({ message });
    } catch (error) {
      setFeedback({ error: error.message });
    } finally {
      setPending(false);
    }
  }

  function upload(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!imageTypes.includes(file.type) || file.size > 4 * 1024 * 1024) {
      setFeedback({ error: 'Pilih foto JPEG, PNG, atau WebP dengan ukuran maksimal 4 MB.' });
      return;
    }
    change({ method: 'PUT', headers: { 'Content-Type': file.type }, body: file }, 'Foto wajah disimpan.');
  }

  return <fieldset className="profile-fields application">
    <legend>Foto wajah</legend>
    <div className="promotion-photo-editor">
      <CandidatePortrait photoUrl={photo?.photoUrl} />
      <div className="application">
        <label>Unggah foto wajah<input type="file" accept={imageTypes.join(',')}
          onChange={upload} disabled={pending || !photo?.enabled} /></label>
        <p>Foto diperkecil hingga di bawah 100 KB. Anda bisa memilih memakai foto ini saat membuat iklan Cari Kerja.</p>
        {photo?.enabled === false && <p>Penyimpanan foto belum dikonfigurasi.</p>}
        {photo?.photoUrl && <button type="button" className="secondary" disabled={pending}
          onClick={() => change({ method: 'DELETE' }, 'Foto wajah dihapus.')}>Hapus foto wajah</button>}
      </div>
    </div>
    {(feedback?.error || result?.error) && <p className="error" role="alert">{feedback?.error || result.error}</p>}
    {feedback?.message && <p role="status">{feedback.message}</p>}
  </fieldset>;
}
