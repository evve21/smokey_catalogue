import type { Env } from '../../_lib/env';
import { jsonResponse, NO_STORE_HEADERS } from '../../_lib/http';
import { getGlobalShowPrices } from '../../_lib/supplements';
import { normalizeWhatsAppNumber } from '../../../shared/validation';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const whatsappNumber = normalizeWhatsAppNumber(
    context.env.WHATSAPP_NUMBER || '6280000000000'
  );
  const storeBrandName = context.env.STORE_BRAND_NAME || "Smokey's Protein Smoothies";
  const r2PublicUrl = (context.env.R2_PUBLIC_URL || '').replace(/\/+$/, '');
  const showPrices = await getGlobalShowPrices(context.env.DB);

  return jsonResponse(
    {
      whatsappNumber,
      storeBrandName,
      r2PublicUrl,
      showPrices,
    },
    200,
    NO_STORE_HEADERS
  );
};
