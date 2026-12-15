import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { requestJson } from '../../shared/http.js';

const siteOrigins = ['https://www.lowongan1.com', 'https://lowongan1.com',
  'https://www.lowongankerja1.com', 'https://lowongankerja1.com'];

const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' });

function messageBody(body) {
  const urls = /(https?:\/\/[^\s/]+\/lowongan\/[a-z0-9-]+|(?<![\w/:])\/lowongan\/[a-z0-9-]+)/gi;
  return body.split(urls).map((part, index) => {
    if (index % 2 === 0) return part;
    let url;
    try {
      url = new URL(part, window.location.origin);
    } catch {
      return part;
    }
    if (url.origin !== window.location.origin && !siteOrigins.includes(url.origin)) return part;
    return <a key={index} href={url.href} target="_blank" rel="noreferrer">{part}</a>;
  });
}

export default function ChatDialog({ initialThread, admin, onClose }) {
  const dialog = useRef(null);
  const base = admin ? '/api/auth/admin/chat' : '/api/auth/recruitment/chat';
  const [threads, setThreads] = useState(null);
  const [threadId, setThreadId] = useState(initialThread ?? null);
  const [thread, setThread] = useState(null);
  const [older, setOlder] = useState(null);
  const [listCursor, setListCursor] = useState(null);
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => { dialog.current.showModal(); }, []);

  useEffect(() => {
    if (threadId) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ q });
    if (listCursor) params.set('before', listCursor);
    requestJson(base + '?' + params, { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setThreads(result); })
      .catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, [base, threadId, q, listCursor, revision]);

  useEffect(() => {
    if (!threadId) return;
    const controller = new AbortController();
    const params = older ? '?' + new URLSearchParams({ before: older }) : '';
    let timer;
    async function refresh() {
      try {
        const result = await requestJson(base + '/' + threadId + params, { signal: controller.signal });
        if (!controller.signal.aborted) setThread(result);
      } catch (error) {
        if (!controller.signal.aborted) setError(error.message);
      } finally {
        if (!controller.signal.aborted && !older) timer = setTimeout(refresh, 4000);
      }
    }
    refresh();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [base, threadId, older, revision]);

  function open(id) {
    setThreadId(id);
    setThread(null);
    setOlder(null);
    setError('');
    setMessage('');
  }

  async function send(event) {
    event.preventDefault();
    setPending(true);
    setError('');
    try {
      await requestJson(base + '/' + threadId + '/messages', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message })
      });
      setMessage('');
      setOlder(null);
      setRevision(value => value + 1);
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  async function toggleChat(user) {
    setPending(true);
    setError('');
    try {
      await requestJson('/api/auth/admin/access/users/' + user.id + '/chat-status', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ enabled: !user.chatEnabled })
      });
      setRevision(value => value + 1);
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  return <dialog ref={dialog} className="profile-dialog" onClose={onClose} aria-labelledby="chat-title">
    <div className="dialog-heading">
      <h2 id="chat-title">{admin ? 'Pantau percakapan' : 'Chat rekrutmen'}</h2>
      <button className="save-icon" onClick={() => dialog.current.close()} aria-label="Tutup chat"><X size={20} /></button>
    </div>
    {threadId ? <>
      <button className="secondary" onClick={() => open(null)}>Semua percakapan</button>
      {thread && <>
        <h3>{thread.company} · {thread.seeker}</h3>
        {thread.job && <p>{thread.job}</p>}
        {admin && thread.participants?.length > 0 && <ul className="company-list" aria-label="Akun dalam percakapan">
          {thread.participants.map(participant => <li key={participant.id}>
            <div><strong>{participant.email}</strong>{participant.chatEnabled === false && <p>Chat nonaktif</p>}</div>
            {['employer', 'job_seeker'].includes(participant.role) && <button className="secondary" type="button" disabled={pending}
              onClick={() => toggleChat(participant)}>{participant.chatEnabled ? 'Matikan chat' : 'Aktifkan chat'}</button>}
          </li>)}
        </ul>}
        <div className="account-actions">
          {thread.next && <button className="secondary" onClick={() => setOlder(thread.next)}>Pesan lebih lama</button>}
          {older && <button className="secondary" onClick={() => setOlder(null)}>Pesan terbaru</button>}
        </div>
        <ul className="chat-messages" aria-label="Pesan">
          {thread.messages.map(item => <li key={item.id} className={item.isMine ? 'own-message' : ''}>
            <strong>{item.isMine ? 'Anda' : item.sender}</strong>
            <time dateTime={item.createdAt}>{dateFormat.format(new Date(item.createdAt))} WIB</time>
            <p>{messageBody(item.body)}</p>
          </li>)}
        </ul>
        {!thread.messages.length && <p>Belum ada pesan.</p>}
        {!admin && thread.canSend === false && <p>Pengiriman pesan di percakapan ini dinonaktifkan.</p>}
        {!admin && thread.canSend !== false && <form className="application" onSubmit={send}>
          <label>Pesan<textarea value={message} maxLength={2000} rows={3} onChange={event => setMessage(event.target.value)} required /></label>
          <p>Super Admin dapat meninjau percakapan untuk moderasi.</p>
          <button className="primary" disabled={pending || !message.trim()}>{pending ? 'Mengirim…' : 'Kirim pesan'}</button>
        </form>}
      </>}
    </> : <>
      <form className="application" onSubmit={event => {
        event.preventDefault();
        setListCursor(null);
        setQ(search);
        setRevision(value => value + 1);
      }}>
        <label>Cari percakapan<input type="search" value={search} onChange={event => setSearch(event.target.value)} maxLength={120} /></label>
        <button className="secondary">Cari</button>
      </form>
      {threads?.threads.length ? <ul className="company-list">
        {threads.threads.map(item => <li key={item.id}>
          <div><strong>{item.company} · {item.seeker}</strong><p>{item.job || 'Kontak kandidat'}{item.email && ' · ' + item.email}</p></div>
          <button className="secondary" onClick={() => open(item.id)}>Buka chat</button>
        </li>)}
      </ul> : threads && <p>Belum ada percakapan.</p>}
      <div className="account-actions">
        {listCursor && <button className="secondary" onClick={() => setListCursor(null)}>Halaman pertama</button>}
        {threads?.next && <button className="secondary" onClick={() => setListCursor(threads.next)}>Berikutnya</button>}
      </div>
    </>}
    {error && <p className="error" role="alert">{error}</p>}
    {!error && !(threadId ? thread : threads) && <p role="status">Memuat chat…</p>}
  </dialog>;
}
