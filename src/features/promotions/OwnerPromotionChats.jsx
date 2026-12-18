import React, { useEffect, useId, useRef, useState } from 'react';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import { wibDate } from '../../shared/wibDate.js';
import { chatApi, InlineConversation } from '../recruitment/InlineConversation.jsx';

export default function OwnerPromotionChats({ promotionCode }) {
  const [before, setBefore] = useState('');
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState(null);
  const conversation = useRef(null);
  const conversationId = useId();
  const query = new URLSearchParams({ before, revision });
  const result = useLocationList(chatApi + '/promotion/' + promotionCode + '/threads?' + query, null);
  const data = result?.items;

  useEffect(() => {
    if (selected) conversation.current?.focus();
  }, [selected]);

  function refresh() {
    setBefore('');
    setRevision(value => value + 1);
  }

  return <section className="application promotion-chat-inbox" aria-label="Chat dari pemberi kerja">
    <h2>Chat dari Pemberi Kerja</h2>
    {!result && <p role="status">Memuat daftar chat…</p>}
    {result?.error && <p className="error" role="alert">{result.error}</p>}
    {data?.threads.length === 0 && <p>Belum ada pesan dari pemberi kerja.</p>}
    {data?.threads.length > 0 && <ul className="company-list">{data.threads.map(thread =>
      <li key={thread.id}>
        <div>
          <strong>{thread.company}</strong>
          <p>{thread.isMine && 'Anda: '}{thread.preview}</p>
          <p><time dateTime={thread.sentAt}>{wibDate(thread.sentAt)}</time></p>
        </div>
        <button className="secondary" type="button" aria-expanded={selected?.id === thread.id}
          aria-controls={selected?.id === thread.id ? conversationId : undefined}
          aria-label={(selected?.id === thread.id ? 'Tutup chat dengan ' : 'Lanjutkan chat dengan ') + thread.company}
          onClick={() => setSelected(selected?.id === thread.id ? null : thread)}>
          {selected?.id === thread.id ? 'Tutup chat' : 'Lanjutkan chat'}
        </button>
      </li>)}</ul>}
    <div className="account-actions">
      <button className="secondary" type="button" onClick={refresh}>Muat ulang daftar chat</button>
      {before && <button className="secondary" type="button" onClick={() => setBefore('')}>Percakapan terbaru</button>}
      {data?.next && <button className="secondary" type="button" onClick={() => setBefore(String(data.next))}>
        Percakapan berikutnya
      </button>}
    </div>
    {selected && <div id={conversationId} ref={conversation} tabIndex={-1}>
      <InlineConversation key={selected.id} initialThread={selected.id}
        title={'Chat dengan ' + selected.company} onSent={refresh} />
    </div>}
  </section>;
}
