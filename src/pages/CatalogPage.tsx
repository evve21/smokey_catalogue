import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  FilterX,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import type { Category, Store, Supplement } from '../../shared/types';
import { ProductCard } from '../components/ProductCard';
import { ProductCardSkeleton } from '../components/ProductCardSkeleton';
import { PublicLayout } from '../components/PublicLayout';
import { publicApi } from '../lib/api';

const PAGE_SIZE = 24;

export function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const initialQ = searchParams.get('q') || '';
  const [searchInput, setSearchInput] = useState(initialQ);
  const [debouncedQ, setDebouncedQ] = useState(initialQ);

  const category = searchParams.get('category') || '';
  const store = searchParams.get('store') || '';
  const availableOnly = searchParams.get('availableOnly') === 'true';
  const sort = searchParams.get('sort') || 'name_asc';
  const page = Math.max(1, Number(searchParams.get('page') || '1') || 1);

  const [categories, setCategories] = useState<Category[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [items, setItems] = useState<Supplement[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const urlQ = searchParams.get('q') || '';
    setSearchInput(urlQ);
    setDebouncedQ(urlQ);
  }, [searchParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput.trim() !== debouncedQ) {
        setDebouncedQ(searchInput.trim());
        const next = new URLSearchParams(searchParams);
        if (searchInput.trim()) {
          next.set('q', searchInput.trim());
        } else {
          next.delete('q');
        }
        next.set('page', '1');
        setSearchParams(next, { replace: true });
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, debouncedQ, searchParams, setSearchParams]);

  useEffect(() => {
    Promise.all([publicApi.getCategories(), publicApi.getStores()])
      .then(([catRes, storeRes]) => {
        setCategories(catRes.items);
        setStores(storeRes.items);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError(null);

    publicApi
      .getSupplements({
        page,
        limit: PAGE_SIZE,
        q: debouncedQ,
        category,
        store,
        availableOnly,
        sort,
      })
      .then((res) => {
        if (!mounted) return;
        setItems(res.items);
        setTotal(res.pagination.total);
        setTotalPages(res.pagination.totalPages);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : 'Unable to load supplement catalog.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [page, debouncedQ, category, store, availableOnly, sort]);

  const updateParam = (key: string, value: string | boolean) => {
    const next = new URLSearchParams(searchParams);
    if (value === '' || value === false) {
      next.delete(key);
    } else {
      next.set(key, String(value));
    }
    next.set('page', '1');
    setSearchParams(next);
  };

  const clearFilters = () => {
    setSearchInput('');
    setDebouncedQ('');
    setSearchParams({});
  };

  const goToPage = (nextPage: number) => {
    const next = new URLSearchParams(searchParams);
    next.set('page', String(nextPage));
    setSearchParams(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const hasActiveFilters = Boolean(
    debouncedQ || category || store || availableOnly || sort !== 'name_asc'
  );

  return (
    <PublicLayout>
      <div className="halftone-red border-b-[3px] border-[#111111]">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <h1 className="font-comic text-4xl sm:text-5xl uppercase tracking-wide text-[#FAF6EC] comic-text-stroke">
            Supplement Catalog
          </h1>
          <p className="mt-2 text-sm sm:text-base font-semibold text-[#FAF6EC]">
            Search our complete product list and check availability across all five Smokey&apos;s
            Bali locations.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Search & Filter Controls */}
        <div className="comic-panel rounded-2xl bg-white p-4 sm:p-5 mb-8 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#111111]" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by product name or brand..."
                className="w-full rounded-xl border-2 border-[#111111] bg-[#FAF6EC] py-2.5 pl-10 pr-4 text-sm font-medium text-[#111111] placeholder:text-neutral-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="md:col-span-3">
              <select
                aria-label="Filter by category"
                value={category}
                onChange={(e) => updateParam('category', e.target.value)}
                className="w-full rounded-xl border-2 border-[#111111] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#111111] focus:outline-none"
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.slug}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                aria-label="Filter by store location"
                value={store}
                onChange={(e) => updateParam('store', e.target.value)}
                className="w-full rounded-xl border-2 border-[#111111] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#111111] focus:outline-none"
              >
                <option value="">All 5 Stores</option>
                {stores.map((st) => (
                  <option key={st.id} value={st.slug}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                aria-label="Sort products"
                value={sort}
                onChange={(e) => updateParam('sort', e.target.value)}
                className="w-full rounded-xl border-2 border-[#111111] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#111111] focus:outline-none"
              >
                <option value="name_asc">Name (A–Z)</option>
                <option value="name_desc">Name (Z–A)</option>
                <option value="newest">Recently Added</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t-2 border-neutral-100">
            <label className="inline-flex items-center gap-2 text-sm font-bold text-[#111111] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => updateParam('availableOnly', e.target.checked)}
                className="h-4 w-4 rounded border-2 border-[#111111] accent-[#1B7A43]"
              />
              <span>Available in at least one store</span>
            </label>

            <div className="flex items-center gap-4 text-xs sm:text-sm font-bold text-neutral-600">
              <span className="inline-flex items-center gap-1.5">
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#D92323]" />
                {total} {total === 1 ? 'supplement' : 'supplements'} found
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1 rounded-lg border-2 border-[#111111] bg-[#FACC15] px-2.5 py-1 text-xs font-black uppercase text-[#111111] hover:bg-[#fde047] cursor-pointer"
                >
                  <FilterX className="h-3.5 w-3.5" />
                  Clear Filters
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Error state */}
        {error && (
          <div className="comic-panel rounded-2xl bg-red-50 p-6 text-center text-[#D92323] mb-8">
            <AlertCircle className="h-6 w-6 mx-auto mb-2" />
            <p className="font-bold">{error}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="comic-btn mt-3 rounded-lg bg-[#D92323] px-4 py-2 text-xs font-black uppercase text-white"
            >
              Retry
            </button>
          </div>
        )}

        {/* Product Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {Array.from({ length: 8 }).map((_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="comic-panel rounded-2xl bg-white p-12 text-center">
            <Search className="h-10 w-10 text-[#D92323] mx-auto mb-3" />
            <h2 className="font-display text-xl font-black uppercase text-[#111111]">
              No supplements match your search
            </h2>
            <p className="mt-1 text-sm text-neutral-600 max-w-md mx-auto">
              Try adjusting your search keywords, selecting a different store, or clearing your
              active filters.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="comic-btn mt-5 inline-flex items-center gap-2 rounded-xl bg-[#FACC15] px-5 py-2.5 text-sm font-black uppercase text-[#111111] cursor-pointer"
              >
                <FilterX className="h-4 w-4" />
                Reset All Filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {items.map((item) => (
                <ProductCard key={item.id} supplement={item} />
              ))}
            </div>

            {totalPages > 1 && (
              <div className="mt-10 flex items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => goToPage(page - 1)}
                  className="comic-btn inline-flex items-center gap-1 rounded-xl bg-white px-4 py-2 text-xs font-black uppercase text-[#111111] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Prev
                </button>
                <span className="px-3 text-sm font-black text-[#111111]">
                  Page {page} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => goToPage(page + 1)}
                  className="comic-btn inline-flex items-center gap-1 rounded-xl bg-white px-4 py-2 text-xs font-black uppercase text-[#111111] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </PublicLayout>
  );
}
