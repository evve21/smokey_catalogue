import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import type { CsvImportResponse, Store } from '../../../shared/types';
import { escapeCsvCell, parseCsv } from '../../../shared/validation';
import { useAdminAuth } from '../../context/AdminAuthContext';

export function AdminImportExportPage() {
  const { api } = useAdminAuth();
  const [stores, setStores] = useState<Store[]>([]);
  const [csvText, setCsvText] = useState('');
  const [previewRows, setPreviewRows] = useState<string[][]>([]);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<CsvImportResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.getStores().then((r) => setStores(r.items)).catch(() => {});
  }, [api]);

  const handleFileUpload = async (file: File | null) => {
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    setPreviewRows(parseCsv(text));
    setImportResult(null);
    setError(null);
  };

  const handleDownloadTemplate = () => {
    const storeHeaders =
      stores.length > 0
        ? stores.map((s) => s.name)
        : ['store_1', 'store_2', 'store_3', 'store_4', 'store_5'];

    const headers = [
      'name',
      'brand',
      'category',
      'description',
      'variant_label',
      'variant_name',
      'price',
      'show_price',
      'variant_price',
      'image_url',
      'is_active',
      ...storeHeaders,
    ];
    const sampleRow1 = [
      'BPI Sports ISO HD',
      'BPI Sports',
      'Protein Powders',
      '100% pure whey protein isolate.',
      'Flavor',
      'Vanilla Cookie',
      '630000',
      'true',
      '',
      '',
      'true',
      ...storeHeaders.map((_, idx) => (idx % 2 === 0 ? 'true' : 'false')),
    ];
    const sampleRow2 = [
      'BPI Sports ISO HD',
      'BPI Sports',
      'Protein Powders',
      '100% pure whey protein isolate.',
      'Flavor',
      'Chocolate Brownie',
      '630000',
      'true',
      '645000',
      '',
      'true',
      ...storeHeaders.map((_, idx) => (idx % 2 === 1 ? 'true' : 'false')),
    ];

    const csv =
      '\uFEFF' +
      [
        headers.map(escapeCsvCell).join(','),
        sampleRow1.map(escapeCsvCell).join(','),
        sampleRow2.map(escapeCsvCell).join(','),
      ].join('\r\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'smokeys-import-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async () => {
    if (!csvText.trim()) return;
    setImporting(true);
    setError(null);
    setImportResult(null);
    try {
      const res = await api.importCsv(csvText);
      setImportResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV import failed');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-8 max-w-5xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Bulk CSV Import &amp; Export
        </h1>
        <p className="text-sm text-slate-500">
          Manage 300+ supplements efficiently by importing or exporting your catalog and store
          availability as CSV files.
        </p>
      </div>

      {/* Export & Template */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 mb-1">
              1. Download CSV Template
            </h2>
            <p className="text-xs leading-relaxed text-slate-600">
              Includes required columns (name, brand, category), optional variant/flavor, price,
              image URL columns, and your 5 store columns. Rows with the same name &amp; brand and
              different <code>variant_name</code> automatically group into one product.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-[#F4FBF8] px-4 py-2.5 text-sm font-semibold text-[#0F5C4D] hover:bg-emerald-100 cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Download CSV Template
          </button>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 mb-1">
              Export Current Catalog
            </h2>
            <p className="text-xs leading-relaxed text-slate-600">
              Download all supplements, categories, and current availability across all 5 stores.
            </p>
          </div>
          <a
            href="/api/admin/export"
            className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F5C4D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0B473B]"
          >
            <Download className="h-4 w-4" />
            Export Full Catalog CSV
          </a>
        </div>
      </div>

      {/* Upload & Preview */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 mb-1">
            2. Upload CSV &amp; Preview Before Importing
          </h2>
          <p className="text-xs text-slate-500">
            Duplicate products without variants (matching name &amp; brand) or duplicate variants
            are automatically skipped.
          </p>
        </div>

        {/* Supported Columns Reference */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
          <p className="font-semibold text-slate-800 mb-2">Supported CSV Columns:</p>
          <div className="flex flex-wrap gap-1.5">
            <span className="rounded bg-emerald-100 px-2 py-0.5 font-mono text-emerald-900">name *</span>
            <span className="rounded bg-emerald-100 px-2 py-0.5 font-mono text-emerald-900">brand *</span>
            <span className="rounded bg-emerald-100 px-2 py-0.5 font-mono text-emerald-900">category *</span>
            <span className="rounded bg-white border border-slate-200 px-2 py-0.5 font-mono">description</span>
            <span className="rounded bg-white border border-slate-200 px-2 py-0.5 font-mono">variant_label</span>
            <span className="rounded bg-white border border-slate-200 px-2 py-0.5 font-mono">variant_name</span>
            <span className="rounded bg-white border border-slate-200 px-2 py-0.5 font-mono">price</span>
            <span className="rounded bg-white border border-slate-200 px-2 py-0.5 font-mono">show_price</span>
            <span className="rounded bg-white border border-slate-200 px-2 py-0.5 font-mono">variant_price</span>
            <span className="rounded bg-white border border-slate-200 px-2 py-0.5 font-mono">image_url</span>
            <span className="rounded bg-white border border-slate-200 px-2 py-0.5 font-mono">is_active</span>
            <span className="rounded bg-white border border-slate-200 px-2 py-0.5 font-mono">store columns (true/false)</span>
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            * Required. Multiple rows with the same <code>name</code> + <code>brand</code> and
            different <code>variant_name</code> values are merged into one product.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer">
            <Upload className="h-4 w-4 text-[#0F5C4D]" />
            <span>Select CSV File</span>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => handleFileUpload(e.target.files?.[0] || null)}
              className="hidden"
            />
          </label>

          {previewRows.length > 1 && (
            <button
              type="button"
              disabled={importing}
              onClick={handleImport}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0F5C4D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0B473B] disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              {importing
                ? 'Importing...'
                : `Import ${previewRows.length - 1} Product(s) to Database`}
            </button>
          )}
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Preview Table */}
        {previewRows.length > 1 && !importResult && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Preview ({previewRows.length - 1} rows detected, showing first 15)
            </p>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    {previewRows[0].map((col, idx) => (
                      <th key={idx} className="py-2.5 px-3 font-semibold text-slate-700">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewRows.slice(1, 16).map((row, rIdx) => (
                    <tr key={rIdx}>
                      {previewRows[0].map((_, cIdx) => (
                        <td key={cIdx} className="py-2 px-3 text-slate-600 max-w-[200px] truncate">
                          {row[cIdx] || ''}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Import Results */}
        {importResult && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4">
                <p className="text-xs font-semibold text-emerald-700">Products Created</p>
                <p className="font-display text-2xl font-bold text-emerald-900">
                  {importResult.createdCount}
                </p>
              </div>
              <div className="rounded-xl bg-teal-50 border border-teal-200 p-4">
                <p className="text-xs font-semibold text-teal-700">Variants Added</p>
                <p className="font-display text-2xl font-bold text-teal-900">
                  {importResult.variantsCreatedCount ?? 0}
                </p>
              </div>
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-4">
                <p className="text-xs font-semibold text-amber-700">Skipped (Duplicates)</p>
                <p className="font-display text-2xl font-bold text-amber-900">
                  {importResult.skippedCount}
                </p>
              </div>
              <div className="rounded-xl bg-red-50 border border-red-200 p-4">
                <p className="text-xs font-semibold text-red-700">Errors</p>
                <p className="font-display text-2xl font-bold text-red-900">
                  {importResult.errorCount}
                </p>
              </div>
            </div>

            <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 sticky top-0">
                  <tr>
                    <th className="py-2 px-3">Row</th>
                    <th className="py-2 px-3">Product</th>
                    <th className="py-2 px-3">Brand</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3">Message</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {importResult.results.map((r) => (
                    <tr key={r.rowNumber}>
                      <td className="py-2 px-3 text-slate-500">#{r.rowNumber}</td>
                      <td className="py-2 px-3 font-medium text-slate-900">{r.name}</td>
                      <td className="py-2 px-3 text-slate-600">{r.brand}</td>
                      <td className="py-2 px-3">
                        <span
                          className={`rounded-full px-2 py-0.5 font-semibold ${
                            r.status === 'created'
                              ? 'bg-emerald-100 text-emerald-800'
                              : r.status === 'skipped'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-slate-600">{r.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
