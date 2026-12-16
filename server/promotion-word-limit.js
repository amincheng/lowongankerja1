export const promotionHeadlineLimit = 80;
export const promotionWordLimit = 500;
export const promotionSummaryLength = 12000;

const segmenter = new Intl.Segmenter('id', { granularity: 'word' });

export function promotionWordCount(summary) {
  let count = 0;
  for (const { isWordLike } of segmenter.segment(summary)) {
    if (isWordLike) count++;
  }
  return count;
}
