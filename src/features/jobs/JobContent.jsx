import React from 'react';

export default function JobContent({ blocks, text }) {
  if (!blocks?.length) return <p className="description">{text}</p>;
  return <div className="job-content-blocks">
    {blocks.map(({ type, lines }, index) => {
      if (type === 'paragraph') return <React.Fragment key={index}>
        {lines.map((line, lineIndex) => <p key={lineIndex}>{line}</p>)}
      </React.Fragment>;
      const List = type === 'numbered' ? 'ol' : 'ul';
      return <List key={index}>{lines.map((line, lineIndex) => <li key={lineIndex}>{line}</li>)}</List>;
    })}
  </div>;
}
