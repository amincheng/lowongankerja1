import assert from 'node:assert/strict';
import test from 'node:test';
import { articleListingPath, articlePagePath } from '../src/features/articles/navigation.js';

test('article pagination carries the page number on browsers without URLSearchParams.size', () => {
  const descriptor = Object.getOwnPropertyDescriptor(URLSearchParams.prototype, 'size');
  Reflect.deleteProperty(URLSearchParams.prototype, 'size');
  try {
    assert.equal(articlePagePath('', '', 6), '/artikel?page=6');
    assert.equal(articlePagePath('', 'page=6', 1), '/artikel');
    assert.equal(articlePagePath('kehidupan-kerja', 'category=kehidupan-kerja&q=tim+hybrid&lang=id&page=5', 6),
      '/artikel/kategori/kehidupan-kerja?q=tim+hybrid&lang=id&page=6');
    assert.equal(articleListingPath('kehidupan-kerja', new URLSearchParams({ q: 'tim hybrid' })),
      '/artikel/kategori/kehidupan-kerja?q=tim+hybrid');
  } finally {
    if (descriptor) Object.defineProperty(URLSearchParams.prototype, 'size', descriptor);
  }
});
