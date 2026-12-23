import { describe, expect, it } from 'vitest';
import {
  buildWhatsAppUrl,
  escapeCsvCell,
  formatPriceIdr,
  isValidImageUrl,
  normalizeWhatsAppNumber,
  parseBooleanFlag,
  parseCsv,
  parsePriceIdr,
  slugify,
} from '../shared/validation';

describe('shared validation & formatting utilities', () => {
  it('normalizes Indonesian WhatsApp numbers and builds click-to-chat URLs', () => {
    expect(normalizeWhatsAppNumber('081234567890')).toBe('6281234567890');
    expect(normalizeWhatsAppNumber('+62 812-3456-7890')).toBe('6281234567890');

    const url = buildWhatsAppUrl(
      '081234567890',
      'Product Name: Vitamin C 1000mg\nBrand: NOW Foods'
    );
    expect(url).toContain('https://wa.me/6281234567890?text=');
    expect(url).toContain(encodeURIComponent('Product Name: Vitamin C 1000mg'));
  });

  it('generates clean URL slugs', () => {
    expect(slugify("Smokey's Gold Standard Whey 100%")).toBe('smokeys-gold-standard-whey-100');
  });

  it('parses RFC 4180 CSV with quoted commas and escaped quotes', () => {
    const csv = `\uFEFFname,brand,category,description,store_1\n"Whey, Chocolate","Optimum ""ON""",Protein Powders,"Smooth, rich flavor",true`;
    const rows = parseCsv(csv);
    expect(rows).toHaveLength(2);
    expect(rows[1][0]).toBe('Whey, Chocolate');
    expect(rows[1][1]).toBe('Optimum "ON"');
    expect(rows[1][3]).toBe('Smooth, rich flavor');
    expect(parseBooleanFlag(rows[1][4])).toBe(true);
  });

  it('escapes CSV cells containing commas or quotes', () => {
    expect(escapeCsvCell('hello, world')).toBe('"hello, world"');
    expect(escapeCsvCell('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsvCell('plain')).toBe('plain');
  });

  it('formats and parses IDR prices safely', () => {
    expect(formatPriceIdr(630000)).toBe('Rp 630.000');
    expect(formatPriceIdr(0)).toBe('Rp 0');
    expect(formatPriceIdr(null)).toBe('');

    expect(parsePriceIdr('Rp 630.000')).toBe(630000);
    expect(parsePriceIdr('630,000')).toBe(630000);
    expect(parsePriceIdr(450000)).toBe(450000);
    expect(parsePriceIdr('')).toBeNull();
    expect(parsePriceIdr(-100)).toBeNull();
  });

  it('validates external image URLs strictly', () => {
    expect(isValidImageUrl('https://cdn.example.com/whey.webp')).toBe(true);
    expect(isValidImageUrl('http://example.com/a.jpg')).toBe(true);
    expect(isValidImageUrl('javascript:alert(1)')).toBe(false);
    expect(isValidImageUrl('not-a-url')).toBe(false);
  });
});
