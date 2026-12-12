import React from 'react';

function validHref(value) {
  return /^https?:\/\/[^\s\\]+$/i.test(value) ||
    /^\/(?!\/)[^\s\\]*$/.test(value) ||
    /^#[a-z0-9-]+$/i.test(value) ||
    /^mailto:[^\s@]+@[^\s@]+$/i.test(value);
}

function inline(text) {
  const tokens = /\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*([^*\n]+)\*\*/g;
  const parts = [];
  let start = 0;
  for (const token of text.matchAll(tokens)) {
    parts.push(text.slice(start, token.index));
    if (token[3]) parts.push(<strong key={token.index}>{token[3]}</strong>);
    else if (validHref(token[2])) parts.push(<a key={token.index} href={token[2]}>{token[1]}</a>);
    else parts.push(token[1]);
    start = token.index + token[0].length;
  }
  parts.push(text.slice(start));
  return parts;
}

export default function SiteText({ body }) {
  return body.trim().split(/(?:\r?\n)[\t ]*(?:\r?\n)+/).map((block, index) => {
    const lines = block.trim().split(/\r?\n/);
    if (lines.every(line => line.startsWith('- '))) {
      return <ul key={index}>{lines.map((line, position) => <li key={position}>{inline(line.slice(2))}</li>)}</ul>;
    }
    return <p key={index}>{inline(lines.join(' '))}</p>;
  });
}
