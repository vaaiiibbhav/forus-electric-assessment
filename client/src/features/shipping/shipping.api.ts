import { api, unwrap } from '../../lib/api';
import type { ShippingQuote, ShippingQuoteInput } from '../../types';

export async function getShippingQuote(input: ShippingQuoteInput): Promise<ShippingQuote> {
  const { quote } = await unwrap<{ quote: ShippingQuote }>(api.post('/shipping/quote', input));
  return quote;
}
