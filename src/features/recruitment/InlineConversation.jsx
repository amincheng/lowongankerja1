import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { requestJson } from '../../shared/http.js';
import ChatMessages from './ChatMessages.jsx';

export const chatApi = '/api/auth/recruitment/chat';

export function InlineConversation({ initialThread, allowSending = true, startThread, title, onSent, autoScroll = false }) {
  const [threadId, setThreadId] = useState(initialThread ?? null);
  const [thread, setThread] = useState(null);
  const [older, setOlder] = useState(null);
  const [revision, setRevision] = useState(0);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [historyError, setHistoryError] = useState('');
  const history = useRef(null);
  const followLatest = useRef(true);
  const lastMessage = thread?.messages.at(-1)?.id;

  useLayoutEffect(() => {
    if (autoScroll && !older && followLatest.current && history.current) {
      history.current.scrollTop = history.current.scrollHeight;
    }
  }, [autoScroll, older, lastMessage]);

  useEffect(() => {
    if (!threadId) return;
    const controller = new AbortController();
    const query = older ? '?before=' + older : '';
    let timer;

    async function refresh() {
      try {
        const page = await requestJson(chatApi + '/' + threadId + query, { signal: controller.signal });
        if (controller.signal.aborted) return;
        setThread(page);
        setHistoryError('');
      } catch (error) {
        if (!controller.signal.aborted) {
          setThread(null);
          setHistoryError(error.message);
        }
      } finally {
        if (!controller.signal.aborted && !older) timer = setTimeout(refresh, 5000);
      }
    }

    refresh();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [threadId, older, revision]);

  const canSend = allowSending && (threadId ? thread?.canSend === true : Boolean(startThread));

  async function send(event) {
    event.preventDefault();
    const body = message.trim();
    if (pending || !canSend || !body) return;
    setPending(true);
    setSendError('');
    try {
      const id = threadId ?? await startThread();
      await requestJson(chatApi + '/' + id + '/messages', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: body })
      });
      followLatest.current = true;
      setThreadId(id);
      setMessage('');
      setOlder(null);
      setRevision(value => value + 1);
      onSent?.();
    } catch (error) {
      setSendError(error.message);
    } finally {
      setPending(false);
    }
  }

  return <section className="application" aria-label={title}>
    <h2>{title}</h2>
    <div className="conversation-history" ref={history} onScroll={autoScroll ? event => {
      const region = event.currentTarget;
      followLatest.current = region.scrollHeight - region.scrollTop - region.clientHeight < 60;
    } : undefined}>
      {threadId && !thread && !historyError && <p role="status">Memuat percakapan…</p>}
      {historyError && <>
        <p className="error" role="alert">{historyError}</p>
        <button className="secondary" type="button" onClick={() => setRevision(value => value + 1)}>Muat ulang riwayat chat</button>
      </>}
      {!threadId && <p>Belum ada pesan dengan kandidat ini.</p>}
      {thread && <>
        {(thread.next || older) && <div className="account-actions">
          {thread.next && <button className="secondary" type="button" onClick={() => setOlder(thread.next)}>Pesan lebih lama</button>}
          {older && <button className="secondary" type="button" onClick={() => { followLatest.current = true; setOlder(null); }}>Pesan terbaru</button>}
        </div>}
        <ChatMessages messages={thread.messages} />
      </>}
      {(!allowSending || thread?.canSend === false) && <p>Pengiriman pesan tidak tersedia untuk percakapan ini.</p>}
    </div>
    {canSend && <form className="application" onSubmit={send}>
      <label>Isi pesan
        <textarea rows={4} maxLength={2000} value={message} required
          onChange={event => setMessage(event.target.value)} disabled={pending} />
      </label>
      <div className="account-actions">
        <button className="primary" disabled={pending || !message.trim()}>{pending ? 'Mengirim…' : 'Kirim pesan'}</button>
      </div>
      {sendError && <p className="error" role="alert">{sendError}</p>}
    </form>}
  </section>;
}
