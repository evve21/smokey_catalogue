import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckSquare, Eye, EyeOff, FolderTree, Package, Store, Upload } from 'lucide-react';
import type { DashboardSummary } from '../../../shared/types';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { usePublicConfig } from '../../context/PublicConfigContext';

export function AdminOverviewPage() {
  const { api } = useAdminAuth();
  const { refreshConfig } = usePublicConfig();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [showPrices, setShowPrices] = useState(true);
  const [savingPrices, setSavingPrices] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.getDashboard(), api.getSettings()])
      .then(([dash, settings]) => {
        setSummary(dash);
        setShowPrices(settings.showPrices);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load dashboard'))
      .finally(() => setLoading(false));
  }, [api]);

  const handleTogglePrices = async () => {
    setSavingPrices(true);
    try {
      const res = await api.updateSettings({ showPrices: !showPrices });
      setShowPrices(res.showPrices);
      await refreshConfig();
    } finally {
      setSavingPrices(false);
    }
  };

  if (loading) {
    return <div className="text-sm text-slate-500">Loading dashboard overview...</div>;
  }

  if (error || !summary) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        {error || 'Unable to load dashboard summary.'}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Dashboard Overview</h1>
          <p className="text-sm text-slate-500">
            Catalog summary and availability across your store locations.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/admin/availability"
            className="inline-flex items-center gap-2 rounded-xl bg-[#0F5C4D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0B473B]"
          >
            <CheckSquare className="h-4 w-4" />
            Manage Availability
          </Link>
          <Link
            to="/admin/import-export"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Upload className="h-4 w-4" />
            Bulk CSV Import
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Active Supplements
            </span>
            <Package className="h-5 w-5 text-[#0F5C4D]" />
          </div>
          <p className="mt-3 font-display text-3xl font-bold text-slate-900">
            {summary.totalActiveSupplements}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary.totalSupplements} total (including archived)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Categories
            </span>
            <FolderTree className="h-5 w-5 text-[#0F5C4D]" />
          </div>
          <p className="mt-3 font-display text-3xl font-bold text-slate-900">
            {summary.totalCategories}
          </p>
          <p className="mt-1 text-xs text-slate-500">Product classifications</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Active Stores
            </span>
            <Store className="h-5 w-5 text-[#0F5C4D]" />
          </div>
          <p className="mt-3 font-display text-3xl font-bold text-slate-900">
            {summary.totalActiveStores}
          </p>
          <p className="mt-1 text-xs text-slate-500">Physical Bali locations</p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-[#F4FBF8] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#0F5C4D]">
              Global Prices
            </span>
            {showPrices ? (
              <Eye className="h-5 w-5 text-[#0F5C4D]" />
            ) : (
              <EyeOff className="h-5 w-5 text-slate-400" />
            )}
          </div>
          <p className="mt-3 font-display text-2xl font-bold text-slate-900">
            {showPrices ? 'ON (Visible)' : 'OFF (Hidden)'}
          </p>
          <button
            type="button"
            disabled={savingPrices}
            onClick={handleTogglePrices}
            className={`mt-2.5 w-full rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
              showPrices
                ? 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                : 'bg-[#0F5C4D] text-white hover:bg-[#0B473B]'
            }`}
          >
            {showPrices ? 'Turn Prices OFF' : 'Turn Prices ON'}
          </button>
        </div>
      </div>

      {/* Store Availability Summary + Recently Updated */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-bold text-slate-900 mb-4">
            Availability Summary by Store
          </h2>
          <div className="space-y-4">
            {summary.storeAvailabilitySummary.map((st) => {
              const pct =
                summary.totalActiveSupplements > 0
                  ? Math.round((st.available_count / summary.totalActiveSupplements) * 100)
                  : 0;
              return (
                <div key={st.store_id}>
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <span className="font-medium text-slate-800">
                      {st.store_name}{' '}
                      {!st.is_active && (
                        <span className="text-xs text-slate-400">(Inactive)</span>
                      )}
                    </span>
                    <span className="text-xs font-semibold text-[#0F5C4D]">
                      {st.available_count} / {summary.totalActiveSupplements} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#0F5C4D] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-bold text-slate-900 mb-4">
            Recently Updated Products
          </h2>
          <div className="divide-y divide-slate-100">
            {summary.recentlyUpdated.map((item) => (
              <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{item.name}</p>
                  <p className="text-xs text-slate-500 truncate">
                    {item.brand} • {item.category_name}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      item.is_active
                        ? 'bg-[#E6F4F0] text-[#0F5C4D]'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {item.is_active ? 'Active' : 'Archived'}
                  </span>
                  <p className="mt-0.5 text-[11px] text-slate-400">{item.updated_at}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
