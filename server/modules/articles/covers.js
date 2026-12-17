import { getObject, sendObject } from '../storage/r2.js';
import { resizedImageType } from '../storage/image.js';

export const coverKey = (id, version) => 'articles/' + id + '/' + version + '.webp';

export async function sendArticleCover(res, article) {
  if (!article?.version) return res.sendStatus(404);
  if (article.data) return res.type(resizedImageType).send(article.data);
  let object;
  try {
    object = await getObject('media', coverKey(article.id, article.version));
  } catch (error) {
    if (error.$metadata?.httpStatusCode === 404 || error.name === 'NoSuchKey') return res.sendStatus(404);
    throw error;
  }
  await sendObject(res, object, { contentType: resizedImageType });
}
