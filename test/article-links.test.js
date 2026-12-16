import test from 'node:test';
import assert from 'node:assert/strict';
import { jobCategoryName, relatedArticle } from '../server/modules/articles/links.js';

test('job links prefer the role in the title and skip unrelated articles', () => {
  const article = { locale: 'id', title: 'Menata waktu', excerpt: 'Mengatur prioritas' };
  assert.equal(jobCategoryName(article), null);
  article.body = [{ type: 'paragraph', text: 'Saat bekerja di hotel.' }];
  assert.match(jobCategoryName(article), /Perhotelan/);
  article.title = 'Lamaran Admin Gudang';
  assert.match(jobCategoryName(article), /Logistik/);
  assert.equal(jobCategoryName({ ...article, locale: 'en' }), null);
});

test('related links exclude self and prefer shared subject words over reading order', () => {
  const article = { slug: 'a', title: 'Latihan wawancara admin gudang' };
  const next = { slug: 'b', title: 'Wawancara pertama' };
  const match = { slug: 'c', title: 'Simulasi seleksi Admin Gudang' };
  assert.equal(relatedArticle(article, [article]), null);
  assert.equal(relatedArticle(article, [article, next, match]), match);
  assert.equal(relatedArticle(article, [next, { ...next, slug: 'd' }]), next);
});
