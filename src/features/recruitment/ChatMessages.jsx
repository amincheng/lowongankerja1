import React from 'react';
import { wibDate } from '../../shared/wibDate.js';

const siteOrigins = ['https://www.lowongan1.com', 'https://lowongan1.com',
  'https://www.lowongankerja1.com', 'https://lowongankerja1.com'];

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

export default function ChatMessages({ messages }) {
  if (!messages.length) return <p>Belum ada pesan.</p>;
  return <ul className="chat-messages" aria-label="Pesan">
    {messages.map(item => <li key={item.id} className={item.isMine ? 'own-message' : ''}>
      <strong>{item.isMine ? 'Anda' : item.sender}</strong>
      <time dateTime={item.createdAt}>{wibDate(item.createdAt)}</time>
      <p>{messageBody(item.body)}</p>
    </li>)}
  </ul>;
}
