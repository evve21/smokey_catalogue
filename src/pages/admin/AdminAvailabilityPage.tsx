import { Fragment, useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Search,
} from 'lucide-react';
import type { Category, Store, Supplement } from '../../../shared/types';
import { useAdminAuth } from '../../context/AdminAuthContext';

export function AdminAvailabilityPage() {
  const { api } = useAdminAuth();

  const [items, setItems] = useState<Supplement[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<string[]>([]);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [brand, setBrand] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [loading, setLoading] = useState(true);
  const [savingCell, setSavingCell] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    Promise.all([api.getStores(), api.getCategories()])
      .then(([sRes, cRes]) => {
        setStores(sRes.items);
        setCategories(cRes.items);
      })
      .catch(() => {});
  }, [api]);

  const loadSupplements = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getSupplements({
        page,
        limit: 25,
        q: debouncedQ,
        categoryId,
        brand,
        status: 'active',
      });
      setItems(res.items);
      setBrands(res.brands);
      setTotal(res.pagination.total);
      setTotalPages(res.pagination.totalPages);
    } catch (err) {
      setToast({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to load availability matrix',
      });
    } finally {
      setLoading(false);
    }
  }, [api, page, debouncedQ, categoryId, brand]);

  useEffect(() => {
    loadSupplements();
  }, [loadSupplements]);

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  };

  const handleToggleProduct = async (
    supplementId: number,
    storeId: number,
    nextValue: boolean,
    productName: string,
    storeName: string
  ) => {
    const cellKey = `s:${supplementId}:${storeId}`;
    setSavingCell(cellKey);

    const previousItems = items;
    setItems((prev) =>
      prev.map((sup) =>
        sup.id === supplementId
          ? {
              ...sup,
              availability: sup.availability.map((av) =>
                av.store_id === storeId ? { ...av, is_available: nextValue } : av
              ),
            }
          : sup
      )
    );

    try {
      const res = await api.updateAvailability(supplementId, [
        { store_id: storeId, is_available: nextValue },
      ]);
      if (res.item) {
        setItems((prev) => prev.map((sup) => (sup.id === supplementId ? res.item : sup)));
      }
      showToast(
        'success',
        `${productName} marked ${nextValue ? 'Available' : 'Unavailable'} at ${storeName}.`
      );
    } catch (err) {
      setItems(previousItems);
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to update store availability.'
      );
    } finally {
      setSavingCell(null);
    }
  };

  const handleToggleVariant = async (
    supplementId: number,
    variantId: number,
    storeId: number,
    nextValue: boolean,
    label: string,
    storeName: string
  ) => {
    const cellKey = `v:${variantId}:${storeId}`;
    setSavingCell(cellKey);

    const previousItems = items;
    setItems((prev) =>
      prev.map((sup) =>
        sup.id === supplementId
          ? {
              ...sup,
              variants: sup.variants.map((v) =>
                v.id === variantId
                  ? {
                      ...v,
                      availability: v.availability.map((av) =>
                        av.store_id === storeId ? { ...av, is_available: nextValue } : av
                      ),
                    }
                  : v
              ),
            }
          : sup
      )
    );

    try {
      const res = await api.updateVariantAvailability(supplementId, variantId, [
        { store_id: storeId, is_available: nextValue },
      ]);
      if (res.item) {
        setItems((prev) => prev.map((sup) => (sup.id === supplementId ? res.item : sup)));
      }
      showToast(
        'success',
        `${label} marked ${nextValue ? 'Available' : 'Unavailable'} at ${storeName}.`
      );
    } catch (err) {
      setItems(previousItems);
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to update variant availability.'
      );
    } finally {
      setSavingCell(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Store Availability Matrix
        </h1>
        <p className="text-sm text-slate-500">
          Toggle availability per product—or per flavor/variant—across all five Bali stores.
        </p>
      </div>

      {toast && (
        <div
          className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium ${
            toast.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="sm:col-span-5 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search supplement or brand..."
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-[#0F5C4D] focus:outline-none"
          />
        </div>
        <div className="sm:col-span-4">
          <select
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-xl border border-slate-200 py-2 px-3 text-sm focus:border-[#0F5C4D] focus:outline-none"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-3">
          <select
            value={brand}
            onChange={(e) => {
              setBrand(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-xl border border-slate-200 py-2 px-3 text-sm focus:border-[#0F5C4D] focus:outline-none"
          >
            <option value="">All Brands</option>
            {brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Matrix Table */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-600">
                <th className="py-3.5 px-4 min-w-[240px]">Product / Variant</th>
                {stores.map((st) => (
                  <th key={st.id} className="py-3.5 px-3 text-center min-w-[130px]">
                    <div>{st.name.replace(/^Smokey's\s+/i, '')}</div>
                    {!st.is_active && (
                      <span className="text-[10px] font-normal text-slate-400">(Inactive)</span>
                    )}
                  </th>
                ))}
                <th className="py-3.5 px-4 text-right min-w-[130px]">Last Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={stores.length + 2} className="py-10 text-center text-slate-500">
                    Loading products...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={stores.length + 2} className="py-10 text-center text-slate-500">
                    No active supplements found.
                  </td>
                </tr>
              ) : (
                items.map((sup) => {
                  const hasVariants = (sup.variants?.length || 0) > 0;
                  const latestAvailUpdate = sup.availability
                    .map((a) => a.updated_at)
                    .filter(Boolean)
                    .sort()
                    .pop();

                  if (hasVariants) {
                    return (
                      <Fragment key={sup.id}>
                        <tr className="bg-slate-50/60">
                          <td colSpan={stores.length + 2} className="py-2.5 px-4">
                            <p className="font-semibold text-slate-900">{sup.name}</p>
                            <p className="text-xs text-slate-500">
                              {sup.brand} • {sup.category_name} • {sup.variants.length}{' '}
                              {sup.variant_label || 'Flavor'}
                              {sup.variants.length === 1 ? '' : 's'}
                            </p>
                          </td>
                        </tr>
                        {sup.variants.map((v) => {
                          const vUpdated = v.availability
                            .map((a) => a.updated_at)
                            .filter(Boolean)
                            .sort()
                            .pop();
                          return (
                            <tr key={`v-${v.id}`} className="hover:bg-slate-50/60">
                              <td className="py-2.5 pl-8 pr-4">
                                <p className="text-sm font-medium text-slate-800">
                                  ↳ {v.name}
                                  {!v.is_active && (
                                    <span className="ml-2 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                                      Inactive
                                    </span>
                                  )}
                                </p>
                              </td>
                              {stores.map((st) => {
                                const av = v.availability.find((a) => a.store_id === st.id);
                                const isAvail = Boolean(av?.is_available);
                                const isSaving = savingCell === `v:${v.id}:${st.id}`;
                                return (
                                  <td key={st.id} className="py-2.5 px-3 text-center">
                                    <button
                                      type="button"
                                      disabled={isSaving}
                                      onClick={() =>
                                        handleToggleVariant(
                                          sup.id,
                                          v.id,
                                          st.id,
                                          !isAvail,
                                          `${sup.name} (${v.name})`,
                                          st.name
                                        )
                                      }
                                      aria-pressed={isAvail}
                                      className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 ${
                                        isAvail
                                          ? 'bg-[#E6F4F0] text-[#0F5C4D] ring-1 ring-emerald-300'
                                          : 'bg-slate-100 text-slate-500 ring-1 ring-slate-200 hover:bg-slate-200/70'
                                      }`}
                                    >
                                      <span
                                        className={`h-2.5 w-2.5 rounded-full ${
                                          isAvail ? 'bg-[#0F5C4D]' : 'bg-slate-400'
                                        }`}
                                      />
                                      {isAvail ? 'Available' : 'Unavailable'}
                                    </button>
                                  </td>
                                );
                              })}
                              <td className="py-2.5 px-4 text-right text-xs text-slate-500">
                                {vUpdated || v.updated_at}
                              </td>
                            </tr>
                          );
                        })}
                      </Fragment>
                    );
                  }

                  return (
                    <tr key={sup.id} className="hover:bg-slate-50/60">
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900">{sup.name}</p>
                        <p className="text-xs text-slate-500">
                          {sup.brand} • {sup.category_name}
                        </p>
                      </td>

                      {stores.map((st) => {
                        const av = sup.availability.find((a) => a.store_id === st.id);
                        const isAvail = Boolean(av?.is_available);
                        const isSaving = savingCell === `s:${sup.id}:${st.id}`;

                        return (
                          <td key={st.id} className="py-3.5 px-3 text-center">
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() =>
                                handleToggleProduct(sup.id, st.id, !isAvail, sup.name, st.name)
                              }
                              aria-pressed={isAvail}
                              className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 ${
                                isAvail
                                  ? 'bg-[#E6F4F0] text-[#0F5C4D] ring-1 ring-emerald-300'
                                  : 'bg-slate-100 text-slate-500 ring-1 ring-slate-200 hover:bg-slate-200/70'
                              }`}
                            >
                              <span
                                className={`h-2.5 w-2.5 rounded-full ${
                                  isAvail ? 'bg-[#0F5C4D]' : 'bg-slate-400'
                                }`}
                              />
                              {isAvail ? 'Available' : 'Unavailable'}
                            </button>
                          </td>
                        );
                      })}

                      <td className="py-3.5 px-4 text-right text-xs text-slate-500">
                        {latestAvailUpdate || sup.updated_at}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
          <span>
            Showing {items.length} of {total} active supplements
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium text-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Prev
            </button>
            <span>
              Page {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium text-slate-700 disabled:opacity-40 cursor-pointer"
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
