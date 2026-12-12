import React, { useState } from 'react';
import { useLocationList } from '../../shared/LocationRegion.jsx';

const date = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' });

export default function RecentChats({ onChat }) {
  const [revision, setRevision] = useState(0);
  const list = useLocationList('/api/auth/admin/chat/recent?revision=' + revision, 'threads');
  return <section className="dashboard-panel">
    <h2>Chat terbaru</h2>
    {!list && <p role="status">Memuat percakapan…</p>}
    {list?.error && <p role="alert">{list.error}</p>}
    {list?.items && (list.items.length ? <ul className="company-list">{list.items.map(thread => <li key={thread.id}>
      <div><strong>{thread.company} · {thread.seeker}</strong>
        <p>{date.format(new Date(thread.lastActivityAt))} WIB{thread.lastSender && ' · ' + thread.lastSender}</p>
        <p>{thread.lastMessage ? thread.lastMessage.slice(0, 140) + (thread.lastMessage.length > 140 ? '…' : '') : 'Belum ada pesan'}</p>
      </div>
      <button className="secondary" type="button" onClick={() => onChat(thread.id)}>Lihat detail chat</button>
    </li>)}</ul> : <p>Belum ada percakapan.</p>)}
    <div className="account-actions">
      <button className="secondary" type="button" onClick={() => onChat()}>Lihat semua percakapan</button>
      <button className="secondary" type="button" onClick={() => setRevision(value => value + 1)}>Muat ulang</button>
    </div>
  </section>;
}
