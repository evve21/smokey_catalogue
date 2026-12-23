import type { CsvImportRowResult } from '../../../shared/types';
import {
  isValidImageUrl,
  parseBooleanFlag,
  parseCsv,
  parsePriceIdr,
  sanitizeString,
  slugify,
} from '../../../shared/validation';
import { requireAdmin } from '../../_lib/auth';
import type { Env } from '../../_lib/env';
import { errorResponse, jsonResponse, NO_STORE_HEADERS } from '../../_lib/http';
import {
  generateUniqueSlug,
  syncSupplementAvailabilityFromVariants,
} from '../../_lib/supplements';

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
    const idxVariantLabel = headers.indexOf('variant_label');
    const idxVariantName = headers.indexOf('variant_name');
    const idxPrice = headers.indexOf('price');
    const idxShowPrice = headers.indexOf('show_price');
    const idxVariantPrice = headers.indexOf('variant_price');
    const idxImageUrl = headers.indexOf('image_url');

    if (idxName === -1 || idxBrand === -1 || idxCategory === -1) {
      return errorResponse(
        'CSV header must include required columns: name, brand, category',
        400,
        undefined,
        NO_STORE_HEADERS
      );
    }

    // Load stores, existing categories, existing products, and existing variants
    const [storesResult, categoriesResult, existingProductsResult, existingVariantsResult] =
      await Promise.all([
        context.env.DB.prepare(`SELECT id, name, slug FROM stores ORDER BY id ASC`).all<{
          id: number;
          name: string;
          slug: string;
        }>(),
        context.env.DB.prepare(`SELECT id, name FROM categories`).all<{
          id: number;
          name: string;
        }>(),
        context.env.DB.prepare(
          `SELECT id, LOWER(name) AS lname, LOWER(brand) AS lbrand FROM supplements`
        ).all<{
          id: number;
          lname: string;
          lbrand: string;
        }>(),
        context.env.DB.prepare(
          `SELECT supplement_id, LOWER(name) AS lname FROM supplement_variants`
        ).all<{
          supplement_id: number;
          lname: string;
        }>(),
      ]);

    const stores = storesResult.results || [];
    const categoryMap = new Map<string, number>();
    for (const c of categoriesResult.results || []) {
      categoryMap.set(c.name.toLowerCase(), c.id);
    }

    const productIdMap = new Map<string, number>();
    for (const p of existingProductsResult.results || []) {
      productIdMap.set(p.lname.trim(), p.id);
    }

    const existingVariantKeys = new Set<string>();
    const variantSortCounter = new Map<number, number>();
    for (const v of existingVariantsResult.results || []) {
      existingVariantKeys.add(`${v.supplement_id}::${v.lname}`);
      variantSortCounter.set(
        v.supplement_id,
        (variantSortCounter.get(v.supplement_id) ?? 0) + 1
      );
    }

    // Map store columns by store name, slug, store_id, or store_N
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
    let variantsCreatedCount = 0;
    let skippedCount = 0;
    let errorCount = 0;
    const adminEmail = authResult.auth.user.email;
    const touchedVariantSupplements = new Set<number>();

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      const rowNumber = i + 1;
      const name = sanitizeString(row[idxName], 200);
      const brand = sanitizeString(row[idxBrand], 120);
      const categoryName = sanitizeString(row[idxCategory], 100);
      const description = idxDescription !== -1 ? sanitizeString(row[idxDescription], 2500) : '';
      const isActive =
        idxActive !== -1 && row[idxActive] !== undefined && row[idxActive] !== ''
          ? parseBooleanFlag(row[idxActive])
          : true;
      const variantLabel =
        idxVariantLabel !== -1 && row[idxVariantLabel]
          ? sanitizeString(row[idxVariantLabel], 50) || 'Flavor'
          : 'Flavor';
      const variantName = idxVariantName !== -1 ? sanitizeString(row[idxVariantName], 120) : '';
      const productPrice = idxPrice !== -1 ? parsePriceIdr(row[idxPrice]) : null;
      const showPrice =
        idxShowPrice !== -1 && row[idxShowPrice] !== undefined && row[idxShowPrice] !== ''
          ? parseBooleanFlag(row[idxShowPrice])
          : true;
      const variantPrice = idxVariantPrice !== -1 ? parsePriceIdr(row[idxVariantPrice]) : null;
      const rawImageUrl = idxImageUrl !== -1 ? sanitizeString(row[idxImageUrl], 1000) : '';
      const validImageUrl = rawImageUrl && isValidImageUrl(rawImageUrl) ? rawImageUrl : null;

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

      const prodKey = name.trim().toLowerCase();
      let supplementId = productIdMap.get(prodKey);
      let createdProductThisRow = false;

      if (!supplementId) {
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
        const productImageKey = !variantName ? validImageUrl : null;
        const inserted = await context.env.DB.prepare(
          `INSERT INTO supplements (name, slug, brand, category_id, description, variant_label, price, show_price, image_key, is_active)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           RETURNING id`
        )
          .bind(
            name,
            slug,
            brand,
            categoryId,
            description,
            variantLabel,
            productPrice,
            showPrice ? 1 : 0,
            productImageKey,
            isActive ? 1 : 0
          )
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

        supplementId = inserted.id;
        productIdMap.set(prodKey, supplementId);
        createdProductThisRow = true;
        createdCount++;

        // Initialize supplement_availability
        const initStmts = storeColumnIndexes.map(({ storeId, colIdx }) => {
          const isAvailable =
            !variantName && colIdx !== -1 ? parseBooleanFlag(row[colIdx]) : false;
          return context.env.DB.prepare(
            `INSERT INTO supplement_availability (supplement_id, store_id, is_available, updated_at, updated_by)
             VALUES (?, ?, ?, datetime('now'), ?)`
          ).bind(supplementId, storeId, isAvailable ? 1 : 0, adminEmail);
        });
        if (initStmts.length > 0) {
          await context.env.DB.batch(initStmts);
        }
      } else if (!variantName) {
        skippedCount++;
        results.push({
          rowNumber,
          name,
          brand,
          status: 'skipped',
          message: 'Duplicate product (a product with the same name already exists).',
        });
        continue;
      }

      if (variantName) {
        const vKey = `${supplementId}::${variantName.toLowerCase()}`;
        if (existingVariantKeys.has(vKey)) {
          skippedCount++;
          results.push({
            rowNumber,
            name: `${name} (${variantName})`,
            brand,
            status: 'skipped',
            message: 'Duplicate variant already exists for this product.',
          });
          continue;
        }

        const sortOrder = variantSortCounter.get(supplementId) ?? 0;
        const insertedVariant = await context.env.DB.prepare(
          `INSERT INTO supplement_variants (supplement_id, name, price, image_key, sort_order, is_active)
           VALUES (?, ?, ?, ?, ?, 1)
           RETURNING id`
        )
          .bind(supplementId, variantName, variantPrice, validImageUrl, sortOrder)
          .first<{ id: number }>();

        if (!insertedVariant) {
          errorCount++;
          results.push({
            rowNumber,
            name: `${name} (${variantName})`,
            brand,
            status: 'error',
            message: 'Failed to insert variant.',
          });
          continue;
        }

        variantSortCounter.set(supplementId, sortOrder + 1);
        existingVariantKeys.add(vKey);
        variantsCreatedCount++;

        const vAvailStmts = storeColumnIndexes.map(({ storeId, colIdx }) => {
          const isAvailable = colIdx !== -1 ? parseBooleanFlag(row[colIdx]) : false;
          return context.env.DB.prepare(
            `INSERT INTO variant_availability (variant_id, store_id, is_available, updated_at, updated_by)
             VALUES (?, ?, ?, datetime('now'), ?)`
          ).bind(insertedVariant.id, storeId, isAvailable ? 1 : 0, adminEmail);
        });
        if (vAvailStmts.length > 0) {
          await context.env.DB.batch(vAvailStmts);
        }

        touchedVariantSupplements.add(supplementId);

        results.push({
          rowNumber,
          name: `${name} (${variantName})`,
          brand,
          status: 'created',
          message: createdProductThisRow
            ? 'Product and variant created.'
            : 'Variant added to existing product.',
        });
      } else {
        results.push({
          rowNumber,
          name,
          brand,
          status: 'created',
          message: 'Imported successfully.',
        });
      }
    }

    // Sync parent supplement_availability from active variants
    for (const supId of touchedVariantSupplements) {
      await syncSupplementAvailabilityFromVariants(context.env.DB, supId, adminEmail);
    }

    return jsonResponse(
      {
        totalRows: rows.length - 1,
        createdCount,
        variantsCreatedCount,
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
