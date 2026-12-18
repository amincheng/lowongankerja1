import React from 'react';
import { safeArticleHref } from '../../../server/article-content.js';

function JobLine({ text, inline }) {
  if (!inline?.length) return text;
  return inline.map((run, index) => {
    let value = run.text;
    if (run.bold) value = <strong>{value}</strong>;
    if (run.italic) value = <em>{value}</em>;
    const href = safeArticleHref(run.href);
    if (href) value = <a href={href} rel="nofollow">{value}</a>;
    return <React.Fragment key={index}>{value}</React.Fragment>;
  });
}

export default function JobContent({ blocks, text }) {
  if (!blocks?.length) return <p className="description">{text}</p>;
  return <div className="job-content-blocks">
    {blocks.map(({ type, lines, inline }, index) => {
      if (type === 'paragraph') return <React.Fragment key={index}>
        {lines.map((line, lineIndex) => <p key={lineIndex}><JobLine text={line} inline={inline?.[lineIndex]} /></p>)}
      </React.Fragment>;
      const List = type === 'numbered' ? 'ol' : 'ul';
      return <List key={index}>{lines.map((line, lineIndex) => <li key={lineIndex}><JobLine text={line} inline={inline?.[lineIndex]} /></li>)}</List>;
    })}
  </div>;
}
