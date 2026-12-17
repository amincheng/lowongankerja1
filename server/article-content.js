export function safeArticleHref(value) {
  if (typeof value !== 'string' || !value.length || value.length > 1000 || /[\u0000-\u0020\u007f\\]/.test(value)) return null;
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  try {
    const url = new URL(value);
    if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) return url.href;
  } catch {
    return null;
  }
  return null;
}

export function articleExcerpt(blocks) {
  const paragraphs = blocks.filter(block => block.type === 'paragraph').map(block => block.text).slice(0, 3);
  const fallback = blocks[0]?.text ?? blocks[0]?.lines?.[0] ?? '';
  const text = (paragraphs.join(' ') || fallback).replace(/\s+/g, ' ').trim();
  if (text.length <= 600) return text;
  const clipped = text.slice(0, 599);
  const boundary = clipped.lastIndexOf(' ');
  return (boundary > 0 ? clipped.slice(0, boundary) : clipped) + '…';
}
