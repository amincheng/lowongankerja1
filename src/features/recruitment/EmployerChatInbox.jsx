import React, { useEffect, useState } from 'react';
import { requestJson } from '../../shared/http.js';
import { wibDate } from '../../shared/wibDate.js';
import { chatApi, InlineConversation } from './InlineConversation.jsx';

export default function EmployerChatInbox() {
  const [search, setSearch] = useState('');
  const [q, setQuery] = useState('');
  const [before, setBefore] = useState('');
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);
  const [selected, setSelected] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const url = chatApi + '/inbox?' + new URLSearchParams({ q, before });
  const current = result?.url === url ? result : null;

  useEffect(() => {
    const controller = new AbortController();
    let timer;
    async function load() {
      try {
        const data = await requestJson(url, { signal: controller.signal });
        if (!controller.signal.aborted) setResult({ url, data });
      } catch (error) {
        if (!controller.signal.aborted) setResult({ url, error: error.message });
      } finally {
        if (!controller.signal.aborted && !before) timer = setTimeout(load, 7000);
      }
    }
    load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [url, before, revision]);

  function refreshLatest() {
    setBefore('');
    setRevision(value => value + 1);
  }

  return <section className="recruiter-chat-inbox" data-detail-open={detailOpen} aria-label="Kelola chat">
    <aside className="recruiter-chat-sidebar" aria-label="Daftar percakapan">
      <header>
        <h2>Percakapan</h2>
        <form className="application" onSubmit={event => {
          event.preventDefault();
          setQuery(search.trim());
          refreshLatest();
        }}>
          <label>Cari kandidat atau perusahaan
            <input type="search" maxLength={120} value={search} onChange={event => setSearch(event.target.value)} />
          </label>
        </form>
      </header>
      <div className="recruiter-chat-list">
        {!current && <p role="status">Memuat percakapan…</p>}
        {current?.error && <p role="alert">{current.error}</p>}
        {current?.data?.threads.length === 0 && <p>Belum ada percakapan yang cocok.</p>}
        {current?.data?.threads.length > 0 && <ul>{current.data.threads.map(thread => <li key={thread.id}>
          <button type="button" aria-pressed={selected?.id === thread.id} onClick={() => {
            setSelected(thread);
            setDetailOpen(true);
          }}>
            <span className="recruiter-chat-row-heading">
              <strong>{thread.seeker}</strong>
              <time dateTime={thread.activityAt}>{wibDate(thread.activityAt)}</time>
            </span>
            <span>{thread.company}{thread.job && ' · ' + thread.job}</span>
            {thread.preview && <span className="recruiter-chat-preview">{thread.isMine && 'Anda: '}{thread.preview}</span>}
          </button>
        </li>)}</ul>}
      </div>
      {(before || current?.data?.next || current?.error) && <div className="account-actions recruiter-chat-pagination">
        {(before || current?.error) && <button className="secondary" type="button" onClick={refreshLatest}>
          {current?.error ? 'Coba lagi' : 'Percakapan terbaru'}
        </button>}
        {current?.data?.next && <button className="secondary" type="button" onClick={() => setBefore(String(current.data.next))}>
          Berikutnya
        </button>}
      </div>}
    </aside>
    <div className="recruiter-chat-content">
      {selected ? <>
        <button className="secondary recruiter-chat-back" type="button" onClick={() => setDetailOpen(false)}>
          Kembali ke daftar percakapan
        </button>
        <InlineConversation key={selected.id} initialThread={selected.id} title={selected.seeker}
          onSent={refreshLatest} autoScroll />
      </> : <p className="recruiter-chat-empty">Pilih kandidat untuk membuka percakapan.</p>}
    </div>
  </section>;
}
