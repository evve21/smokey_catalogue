import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Save, Store as StoreIcon } from 'lucide-react';
import type { Store } from '../../../shared/types';
import { useAdminAuth } from '../../context/AdminAuthContext';

export function AdminStoresPage() {
  const { api } = useAdminAuth();
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadStores = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getStores();
      setStores(res.items);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to load stores',
      });
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    loadStores();
  }, [loadStores]);

  const handleFieldChange = (id: number, field: keyof Store, value: string | number) => {
    setStores((prev) =>
      prev.map((st) => (st.id === id ? { ...st, [field]: value } : st))
    );
  };

  const handleSave = async (e: FormEvent, st: Store) => {
    e.preventDefault();
    setSavingId(st.id);
    setBanner(null);
    try {
      await api.updateStore(st.id, {
        name: st.name,
        address: st.address,
        phone: st.phone,
        maps_url: st.maps_url,
        is_active: st.is_active === 1,
      });
      setBanner({ type: 'success', text: `Updated "${st.name}" successfully.` });
      await loadStores();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update store',
      });
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">Store Locations</h1>
        <p className="text-sm text-slate-500">
          Edit store names, addresses, contact numbers, Google Maps links, and active status.
        </p>
      </div>

      {banner && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            banner.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {banner.text}
        </div>
      )}

      {loading ? (
        <div className="text-sm text-slate-500">Loading store locations...</div>
      ) : (
        <div className="space-y-4">
          {stores.map((st) => (
            <form
              key={st.id}
              onSubmit={(e) => handleSave(e, st)}
              className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E6F4F0] text-[#0F5C4D]">
                    <StoreIcon className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900">{st.name}</h2>
                    <p className="text-xs text-slate-500">
                      Store ID #{st.id} • {st.available_count ?? 0} available products
                    </p>
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={st.is_active === 1}
                    onChange={(e) =>
                      handleFieldChange(st.id, 'is_active', e.target.checked ? 1 : 0)
                    }
                    className="h-4 w-4 rounded border-slate-300 text-[#0F5C4D]"
                  />
                  Active Location
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Store Name
                  </label>
                  <input
                    type="text"
                    required
                    value={st.name}
                    onChange={(e) => handleFieldChange(st.id, 'name', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#0F5C4D] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    WhatsApp / Contact Phone
                  </label>
                  <input
                    type="text"
                    value={st.phone}
                    onChange={(e) => handleFieldChange(st.id, 'phone', e.target.value)}
                    placeholder="6281234567890"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#0F5C4D] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Street Address
                </label>
                <input
                  type="text"
                  required
                  value={st.address}
                  onChange={(e) => handleFieldChange(st.id, 'address', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#0F5C4D] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Google Maps URL
                </label>
                <input
                  type="url"
                  value={st.maps_url}
                  onChange={(e) => handleFieldChange(st.id, 'maps_url', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#0F5C4D] focus:outline-none"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingId === st.id}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0F5C4D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B473B] disabled:opacity-50 cursor-pointer"
                >
                  <Save className="h-4 w-4" />
                  {savingId === st.id ? 'Saving...' : 'Save Location'}
                </button>
              </div>
            </form>
          ))}
        </div>
      )}
    </div>
  );
}
