import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import { requestJson } from '../../shared/http.js';
import { WorkPeriod } from '../job-seeker/WorkHistory.jsx';
import { educationLabels } from './fields.jsx';

export default function CandidateDetails({ companyId, userId, onClose, onChat }) {
  const dialog = useRef(null);
  const result = useLocationList('/api/auth/employer/recruitment/candidates/' + userId + '?' + new URLSearchParams({ companyId }), null);
  const candidate = result?.items;
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => { dialog.current.showModal(); }, []);

  async function chat() {
    setSending(true);
    setError('');
    try {
      const { id } = await requestJson('/api/auth/recruitment/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ companyId: Number(companyId), seekerId: userId })
      });
      dialog.current?.close();
      onChat(id);
    } catch (error) {
      setError(error.message);
    } finally {
      setSending(false);
    }
  }

  return <dialog ref={dialog} className="profile-dialog" onClose={onClose} aria-labelledby="candidate-detail-title">
    <div className="dialog-heading">
      <h2 id="candidate-detail-title">{candidate?.name ?? 'Profil Kandidat'}</h2>
      <button className="save-icon" onClick={() => dialog.current.close()} aria-label="Tutup profil"><X size={20} /></button>
    </div>
    {!result && <p role="status">Memuat profil kandidat…</p>}
    {candidate && <>
      <p>{[candidate.headline, candidate.location].filter(Boolean).join(' · ')}</p>
      {candidate.summary && <p className="recruitment-message">{candidate.summary}</p>}
      {candidate.skills.length > 0 && <p>Skill {candidate.skills.join(', ')}</p>}
      {candidate.education && <p>Pendidikan {educationLabels[candidate.education]}</p>}
      {candidate.educationBackground && <section>
        <h3>Latar Belakang Pendidikan</h3>
        <p className="recruitment-message">{candidate.educationBackground}</p>
      </section>}
      {candidate.experienceMonths != null && <p>Pengalaman kerja {candidate.experienceMonths} bulan</p>}
      {candidate.workHistory != null && <section className="work-history">
        <h3>Riwayat Kerja</h3>
        {candidate.workHistory.length ? <ul className="company-list">{candidate.workHistory.map(item => <li key={item.id}>
          <div><strong>{item.title} · {item.company}</strong><p><WorkPeriod entry={item} /></p>
            {item.description && <p className="recruitment-message">{item.description}</p>}
          </div>
        </li>)}</ul> : <p>Belum ada riwayat kerja yang dibagikan.</p>}
      </section>}
      <button className="primary" disabled={sending} onClick={chat}>Chat kandidat</button>
    </>}
    {(result?.error || error) && <p role="alert">{result?.error || error}</p>}
  </dialog>;
}
