import { safeArticleHref } from '../../../server/article-content.js';

export function readRichBlocks(editor) {
  const blocks = [];
  let paragraph = [];

  function inline(node, marks, output, onBreak) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (node.textContent) output().push({ text: node.textContent, ...marks });
      return;
    }
    if (node.nodeName === 'BR') {
      onBreak();
      return;
    }
    const next = { ...marks };
    if (['B', 'STRONG'].includes(node.nodeName) || node.style?.fontWeight === 'bold' || Number(node.style?.fontWeight) >= 600) next.bold = true;
    if (['I', 'EM'].includes(node.nodeName) || node.style?.fontStyle === 'italic') next.italic = true;
    if (node.nodeName === 'A') {
      const href = safeArticleHref(node.getAttribute('href'));
      if (href) next.href = href;
    }
    node.childNodes.forEach(child => inline(child, next, output, onBreak));
  }

  function text(runs) {
    return runs.map(run => run.text).join('').trim();
  }

  function add(type, rows) {
    const values = rows.map(runs => ({ text: text(runs), runs })).filter(row => row.text);
    if (!values.length) return;
    const block = { type, lines: values.map(row => row.text) };
    if (values.some(row => row.runs.some(run => run.bold || run.italic || run.href))) {
      block.inline = values.map(row => row.runs);
    }
    blocks.push(block);
  }

  function flush() {
    add('paragraph', [paragraph]);
    paragraph = [];
  }

  function row(node) {
    const runs = [];
    inline(node, {}, () => runs, () => runs.push({ text: '\n' }));
    return runs;
  }

  function read(node) {
    if (['UL', 'OL'].includes(node.nodeName)) {
      flush();
      add(node.nodeName === 'OL' ? 'numbered' : 'bullet', Array.from(node.children, row));
    } else if (['H2', 'H3'].includes(node.nodeName)) {
      flush();
      add(node.nodeName === 'H2' ? 'heading' : 'subheading', [row(node)]);
    } else if (['DIV', 'P'].includes(node.nodeName)) {
      flush();
      node.childNodes.forEach(read);
      flush();
    } else {
      inline(node, {}, () => paragraph, flush);
    }
  }

  editor.childNodes.forEach(read);
  flush();
  return blocks;
}

export function appendRichLine(element, text, runs) {
  if (!runs?.length) {
    element.textContent = text;
    return;
  }
  for (const run of runs) {
    let node = document.createTextNode(run.text);
    for (const tag of [run.bold && 'strong', run.italic && 'em', run.href && 'a'].filter(Boolean)) {
      const href = tag === 'a' ? safeArticleHref(run.href) : null;
      if (tag === 'a' && !href) continue;
      const wrapper = document.createElement(tag);
      if (href) wrapper.setAttribute('href', href);
      wrapper.append(node);
      node = wrapper;
    }
    element.append(node);
  }
}
