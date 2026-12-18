import React, { useState } from 'react';
import { requestJson } from '../../shared/http.js';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import { chatApi, InlineConversation } from '../recruitment/InlineConversation.jsx';
import { jsonOptions } from './PromotionFields.jsx';

export default function PromotionConversation({ promotion, company }) {
  const [retry, setRetry] = useState(0);
  const lookup = chatApi + '/promotion/' + promotion.code + '?' + new URLSearchParams({ companyId: company, retry });
  const existing = useLocationList(lookup, null);

  function startThread() {
    return requestJson(chatApi, jsonOptions('POST', {
      companyId: Number(company), promotionCode: promotion.code
    })).then(result => result.id);
  }

  if (existing?.items) {
    return <InlineConversation initialThread={existing.items.threadId} allowSending={promotion.chatAllowed}
      startThread={startThread} title="Riwayat Chat" />;
  }
  return <section className="application" aria-label="Riwayat Chat">
    <h2>Riwayat Chat</h2>
    {existing?.error ? <>
      <p className="error" role="alert">{existing.error}</p>
      <button className="secondary" type="button" onClick={() => setRetry(value => value + 1)}>Coba lagi</button>
    </> : <p role="status">Memuat percakapan…</p>}
  </section>;
}
