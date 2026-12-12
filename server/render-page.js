import { readFile } from 'node:fs/promises';

const indexPage = new URL('../dist/index.html', import.meta.url);

export async function sendPage(res, title) {
  const html = await readFile(indexPage, 'utf8');
  const escaped = title.replace(/[&<>]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[character]);
  res.type('html').set('Cache-Control', 'no-cache')
    .send(html.replace(/<title>[^<]*<\/title>/i, () => '<title>' + escaped + '</title>'));
}
