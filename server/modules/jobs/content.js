import { safeArticleHref } from '../../article-content.js';

const blockTypes = ['paragraph', 'bullet', 'numbered'];
const validText = (text, limit) => typeof text === 'string' && text.length <= limit && !text.includes('\0');

export function readJobContent(blocks, text, limit, required = true, { allowLinks = true } = {}) {
  if (blocks === undefined) {
    const value = text ?? (required ? null : '');
    if (!validText(value, limit) || (required && !value.trim())) return null;
    return { text: value.trim(), blocks: null };
  }

  if (!Array.isArray(blocks) || blocks.length > limit) return null;
  const result = [];
  let length = 0;
  for (const block of blocks) {
    if (!block || !blockTypes.includes(block.type) || !Array.isArray(block.lines) ||
        !block.lines.length || block.lines.length > limit) return null;
    const lines = [];
    for (const line of block.lines) {
      if (!validText(line, limit) || !line.trim()) return null;
      const value = line.trim();
      length += value.length + 1;
      if (length - 1 > limit) return null;
      lines.push(value);
    }
    const clean = { type: block.type, lines };
    if (block.inline !== undefined) {
      if (!Array.isArray(block.inline) || block.inline.length !== lines.length) return null;
      const inline = [];
      for (const [index, row] of block.inline.entries()) {
        if (!Array.isArray(row) || !row.length || row.length > limit) return null;
        let size = 0;
        const runs = [];
        for (const item of row) {
          if (!validText(item?.text, limit) || !item.text.length) return null;
          size += item.text.length;
          if (size > limit) return null;
          const href = allowLinks && item.href !== undefined ? safeArticleHref(item.href) : undefined;
          if (href === null) return null;
          runs.push({ text: item.text, ...(item.bold === true && { bold: true }), ...(item.italic === true && { italic: true }),
            ...(href && { href }) });
        }
        if (runs.map(run => run.text).join('').trim() !== lines[index]) return null;
        length += size - lines[index].length;
        if (length - 1 > limit) return null;
        inline.push(runs);
      }
      clean.inline = inline;
    }
    result.push(clean);
  }
  if (required && !result.length) return null;
  return { text: result.flatMap(block => block.lines).join('\n'), blocks: result.length ? result : null };
}

export function serializeJobContent(description, requirements, opening, companyProfile) {
  const fields = { description: description.blocks, requirements: requirements.blocks };
  if (opening?.blocks) fields.opening = opening.blocks;
  if (companyProfile?.blocks) fields.companyProfile = companyProfile.blocks;
  return Object.values(fields).some(Boolean) ? JSON.stringify(fields) : null;
}
