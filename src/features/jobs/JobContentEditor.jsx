import React, { useEffect, useId, useRef, useState } from 'react';
import { List, ListOrdered } from 'lucide-react';

function inlineText(node) {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent;
  if (node.nodeName === 'BR') return '\n';
  return Array.from(node.childNodes, inlineText).join('');
}

function readBlocks(editor) {
  const blocks = [];
  let paragraphs = [];
  let line = '';
  function finishLine() {
    if (line.trim()) paragraphs.push(line.trim());
    line = '';
  }
  function finishParagraphs() {
    finishLine();
    if (paragraphs.length) blocks.push({ type: 'paragraph', lines: paragraphs });
    paragraphs = [];
  }
  function read(node) {
    if (node.nodeName === 'UL' || node.nodeName === 'OL') {
      finishParagraphs();
      const lines = Array.from(node.children, inlineText).map(value => value.trim()).filter(Boolean);
      if (lines.length) blocks.push({ type: node.nodeName === 'UL' ? 'bullet' : 'numbered', lines });
    } else if (node.nodeName === 'DIV' || node.nodeName === 'P') {
      finishLine();
      node.childNodes.forEach(read);
      finishLine();
    } else if (node.nodeName === 'BR') {
      finishLine();
    } else {
      line += inlineText(node);
    }
  }
  editor.childNodes.forEach(read);
  finishParagraphs();
  return blocks;
}

const lengthOf = blocks => blocks.flatMap(block => block.lines).join('\n').length;

export function jobEditorValues(form) {
  const content = {};
  for (const editor of form.querySelectorAll('[data-job-content]')) {
    const blocks = readBlocks(editor);
    const required = editor.getAttribute('aria-required') === 'true';
    const limit = Number(editor.dataset.limit);
    if ((required && !blocks.length) || lengthOf(blocks) > limit) {
      editor.focus();
      const label = editor.getAttribute('aria-label');
      return { error: blocks.length ? label + ' maksimal ' + limit.toLocaleString('id-ID') + ' karakter.' : 'Isi ' + label.toLowerCase() + '.' };
    }
    content[editor.dataset.jobContent] = blocks;
  }
  return { content };
}

export default function JobContentEditor({ label, name, limit, required = false, disabled, initialBlocks, initialText,
  describedBy, invalid = false, onContentChange, showCharacterCount = true }) {
  const editor = useRef(null);
  const selection = useRef(null);
  const [length, setLength] = useState(0);
  const [list, setList] = useState('');
  const hint = useId();

  useEffect(() => {
    const blocks = initialBlocks ?? (initialText?.trim()
      ? [{ type: 'paragraph', lines: initialText.split(/\r?\n/) }] : []);
    const elements = [];
    for (const { type, lines } of blocks) {
      if (type === 'paragraph') {
        for (const line of lines) {
          const paragraph = document.createElement('p');
          paragraph.textContent = line;
          elements.push(paragraph);
        }
      } else {
        const list = document.createElement(type === 'numbered' ? 'ol' : 'ul');
        for (const line of lines) {
          const item = document.createElement('li');
          item.textContent = line;
          list.append(item);
        }
        elements.push(list);
      }
    }
    editor.current.replaceChildren(...elements);
    setLength(lengthOf(readBlocks(editor.current)));
  }, [initialBlocks, initialText]);

  function rememberSelection() {
    const current = window.getSelection();
    if (!current?.rangeCount || !editor.current.contains(current.anchorNode) || !editor.current.contains(current.focusNode)) return;
    selection.current = current.getRangeAt(0).cloneRange();
    const anchor = current.anchorNode.nodeType === Node.ELEMENT_NODE ? current.anchorNode : current.anchorNode.parentElement;
    const nearestList = anchor.closest('ul, ol');
    setList(editor.current.contains(nearestList) ? nearestList.nodeName : '');
  }

  function update() {
    rememberSelection();
    const blocks = readBlocks(editor.current);
    setLength(lengthOf(blocks));
    onContentChange?.(blocks, blocks.flatMap(block => block.lines).join('\n'));
  }

  function format(command) {
    const previous = selection.current;
    editor.current.focus();
    if (previous && editor.current.contains(previous.commonAncestorContainer)) {
      const current = window.getSelection();
      current.removeAllRanges();
      current.addRange(previous);
    }
    document.execCommand(command);
    update();
  }

  return <div className="job-editor">
    <span className="job-editor-label">{label}{!required && ' (opsional)'}</span>
    <div className="job-editor-tools" role="group" aria-label={'Format ' + label.toLowerCase()}>
      <button type="button" disabled={disabled} aria-pressed={list === 'UL'}
        onMouseDown={event => event.preventDefault()} onClick={() => format('insertUnorderedList')}><List size={16} /> Bullet list</button>
      <button type="button" disabled={disabled} aria-pressed={list === 'OL'}
        onMouseDown={event => event.preventDefault()} onClick={() => format('insertOrderedList')}><ListOrdered size={16} /> Daftar bernomor</button>
    </div>
    <div ref={editor} className="job-editor-area" role="textbox" aria-label={label} aria-multiline="true" aria-required={required}
      aria-describedby={[showCharacterCount && hint, describedBy].filter(Boolean).join(' ') || undefined}
      aria-invalid={invalid || length > limit || undefined}
      aria-disabled={disabled || undefined}
      contentEditable={!disabled} data-job-content={name} data-limit={limit} onInput={update}
      onKeyUp={rememberSelection} onMouseUp={rememberSelection} onBlur={rememberSelection}
      onPaste={event => {
        event.preventDefault();
        document.execCommand('insertText', false, event.clipboardData.getData('text/plain'));
        update();
      }}
      onDrop={event => event.preventDefault()} />
    {showCharacterCount && <p className={length > limit ? 'error' : undefined} id={hint}>
      {length.toLocaleString('id-ID')} / {limit.toLocaleString('id-ID')} karakter
    </p>}
  </div>;
}
