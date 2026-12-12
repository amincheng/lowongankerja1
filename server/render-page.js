import { readFile } from 'node:fs/promises';

const indexPage = new URL('../dist/index.html', import.meta.url);

const escapeHtml = value => value.replace(/[&<>"]/g, character =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[character]);

export async function sendPage(res, title, description) {
  const html = await readFile(indexPage, 'utf8');
  const titled = html.replace(/<title>[^<]*<\/title>/i, () => '<title>' + escapeHtml(title) + '</title>');
  const page = description
    ? titled.replace('</head>', () => '<meta name="description" content="' + escapeHtml(description) + '" />\n</head>')
    : titled;
  res.type('html').set('Cache-Control', 'no-cache').send(page);
}
