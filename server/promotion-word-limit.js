export const promotionWordLimit = 500;
export const promotionSummaryLength = 12000;

const segmenter = new Intl.Segmenter('id', { granularity: 'word' });

export function promotionWordCount(headline, summary) {
  let count = 0;
  for (const { isWordLike } of segmenter.segment(headline + '\n' + summary)) {
    if (isWordLike) count++;
  }
  return count;
}
