import type { CsvImportRowResult } from '../../../shared/types';
import {
  parseBooleanFlag,
  parseCsv,
  sanitizeString,
  slugify,
} from '../../../shared/validation';
import { requireAdmin } from '../../_lib/auth';
import type { Env } from '../../_lib/env';
import { errorResponse, jsonResponse, NO_STORE_HEADERS } from '../../_lib/http';
import { generateUniqueSlug } from '../../_lib/supplements';

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const authResult = await requireAdmin(context, { requireCsrf: true });
  if ('error' in authResult) return authResult.error;

  try {
    let csvText = '';
    const contentType = context.request.headers.get('Content-Type') || '';

    if (contentType.includes('multipart/form-data')) {
      const formData = await context.request.formData().catch(() => null);
      const file = formData?.get('file') as unknown as File | null;
      if (file && typeof file === 'object' && typeof file.text === 'function') {
        csvText = await file.text();
      }
    } else {
      const body = (await context.request.json().catch(() => null)) as { csv?: unknown } | null;
      if (typeof body?.csv === 'string') {
        csvText = body.csv;
      }
    }

    if (!csvText.trim()) {
      return errorResponse('CSV content is empty', 400, undefined, NO_STORE_HEADERS);
    }

    const rows = parseCsv(csvText);
    if (rows.length < 2) {
      return errorResponse(
        'CSV must include a header row and at least one product row',
        400,
        undefined,
        NO_STORE_HEADERS
      );
    }

    const headers = rows[0].map((h) => h.trim().toLowerCase());
    const idxName = headers.indexOf('name');
    const idxBrand = headers.indexOf('brand');
    const idxCategory = headers.indexOf('category');
    const idxDescription = headers.indexOf('description');
    const idxActive = headers.indexOf('is_active');

    if (idxName === -1 || idxBrand === -1 || idxCategory === -1) {
      return errorResponse(
        'CSV header must include required columns: name, brand, category',
        400,
        undefined,
        NO_STORE_HEADERS
      );
    }

    // Load stores and existing categories + existing product keys
    const [storesResult, categoriesResult, existingProductsResult] = await Promise.all([
      context.env.DB.prepare(`SELECT id, name, slug FROM stores ORDER BY id ASC`).all<{
        id: number;
        name: string;
        slug: string;
      }>(),
      context.env.DB.prepare(`SELECT id, name FROM categories`).all<{
        id: number;
        name: string;
      }>(),
      context.env.DB.prepare(`SELECT LOWER(name) AS lname, LOWER(brand) AS lbrand FROM supplements`).all<{
        lname: string;
        lbrand: string;
      }>(),
    ]);

    const stores = storesResult.results || [];
    const categoryMap = new Map<string, number>();
    for (const c of categoriesResult.results || []) {
      categoryMap.set(c.name.toLowerCase(), c.id);
    }

    const existingKeys = new Set<string>();
    for (const p of existingProductsResult.results || []) {
      existingKeys.add(`${p.lname}::${p.lbrand}`);
    }

    // Map store columns by store_N, store slug, or store name
    const storeColumnIndexes = stores.map((store, idx) => {
      const colByName = headers.indexOf(store.name.toLowerCase());
      const colBySlug = headers.indexOf(store.slug.toLowerCase());
      const colByIndex = headers.indexOf(`store_${idx + 1}`);
      const colById = headers.indexOf(`store_${store.id}`);
      const colIdx = [colByName, colBySlug, colById, colByIndex].find((c) => c !== -1) ?? -1;
      return { storeId: store.id, colIdx };
    });

    const results: CsvImportRowResult[] = [];
    let createdCount = 0;
    let skippedCount = 0;
    let errorCount = 0;
    const adminEmail = authResult.auth.user.email;

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      const rowNumber = i + 1;
      const name = sanitizeString(row[idxName], 200);
      const brand = sanitizeString(row[idxBrand], 120);
      const categoryName = sanitizeString(row[idxCategory], 100);
      const description = idxDescription !== -1 ? sanitizeString(row[idxDescription], 2500) : '';
      const isActive = idxActive !== -1 && row[idxActive] !== '' ? parseBooleanFlag(row[idxActive]) : true;

      if (!name || !brand || !categoryName) {
        errorCount++;
        results.push({
          rowNumber,
          name: name || '(empty)',
          brand: brand || '(empty)',
          status: 'error',
          message: 'Missing required field (name, brand, or category).',
        });
        continue;
      }

      const dupKey = `${name.toLowerCase()}::${brand.toLowerCase()}`;
      if (existingKeys.has(dupKey)) {
        skippedCount++;
        results.push({
          rowNumber,
          name,
          brand,
          status: 'skipped',
          message: 'Duplicate product (same name and brand already exists).',
        });
        continue;
      }

      // Resolve or create category
      let categoryId = categoryMap.get(categoryName.toLowerCase());
      if (!categoryId) {
        const catSlug = await generateUniqueSlug(context.env.DB, slugify(categoryName), 'categories');
        const createdCat = await context.env.DB.prepare(
          `INSERT INTO categories (name, slug) VALUES (?, ?) RETURNING id`
        )
          .bind(categoryName, catSlug)
          .first<{ id: number }>();
        if (!createdCat) {
          errorCount++;
          results.push({
            rowNumber,
            name,
            brand,
            status: 'error',
            message: `Failed to create category "${categoryName}".`,
          });
          continue;
        }
        categoryId = createdCat.id;
        categoryMap.set(categoryName.toLowerCase(), categoryId);
      }

      const slug = await generateUniqueSlug(context.env.DB, slugify(name), 'supplements');
      const inserted = await context.env.DB.prepare(
        `INSERT INTO supplements (name, slug, brand, category_id, description, is_active)
         VALUES (?, ?, ?, ?, ?, ?)
         RETURNING id`
      )
        .bind(name, slug, brand, categoryId, description, isActive ? 1 : 0)
        .first<{ id: number }>();

      if (!inserted) {
        errorCount++;
        results.push({
          rowNumber,
          name,
          brand,
          status: 'error',
          message: 'Database insert failed.',
        });
        continue;
      }

      const availStmts = storeColumnIndexes.map(({ storeId, colIdx }) => {
        const isAvailable = colIdx !== -1 ? parseBooleanFlag(row[colIdx]) : false;
        return context.env.DB.prepare(
          `INSERT INTO supplement_availability (supplement_id, store_id, is_available, updated_at, updated_by)
           VALUES (?, ?, ?, datetime('now'), ?)`
        ).bind(inserted.id, storeId, isAvailable ? 1 : 0, adminEmail);
      });

      if (availStmts.length > 0) {
        await context.env.DB.batch(availStmts);
      }

      existingKeys.add(dupKey);
      createdCount++;
      results.push({
        rowNumber,
        name,
        brand,
        status: 'created',
        message: 'Imported successfully.',
      });
    }

    return jsonResponse(
      {
        totalRows: rows.length - 1,
        createdCount,
        skippedCount,
        errorCount,
        results,
      },
      200,
      NO_STORE_HEADERS
    );
  } catch (err) {
    console.error('CSV import error:', err);
    return errorResponse('Failed to import CSV', 500, undefined, NO_STORE_HEADERS);
  }
};
