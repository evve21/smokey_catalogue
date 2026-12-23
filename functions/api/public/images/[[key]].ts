import type { Env } from '../../../_lib/env';
import { errorResponse } from '../../../_lib/http';
import { getStoredImageResponse } from '../../../_lib/images';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  try {
    const keyParam = context.params.key;
    const key = Array.isArray(keyParam) ? keyParam.join('/') : String(keyParam || '');

    if (!key || key.includes('..')) {
      return errorResponse('Invalid image key', 400);
    }

    const response = await getStoredImageResponse(context.env, key);
    if (!response) {
      return errorResponse('Image not found', 404);
    }

    return response;
  } catch (err) {
    console.error('Error serving stored image:', err);
    return errorResponse('Failed to load image', 500);
  }
};
