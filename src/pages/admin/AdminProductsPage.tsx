import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  EyeOff,
  ImagePlus,
  Plus,
  Search,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import type { Category, Store, Supplement } from '../../../shared/types';
import { formatPriceIdr, isValidImageUrl, parsePriceIdr } from '../../../shared/validation';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { usePublicConfig } from '../../context/PublicConfigContext';

const DEFAULT_IMAGE = '/images/default-supplement.svg';

interface DraftVariant {
  key: string;
  id?: number; // present for existing variants
  name: string;
  price: string;
  isActive: boolean;
  sortOrder: number;
  existingImageUrl: string | null;
  existingImageKey: string | null;
  imageUrlInput: string;
  removeExistingImage?: boolean;
  imageFile: File | null;
  previewUrl: string | null;
  availability: Record<number, boolean>; // store_id -> is_available
}

export function AdminProductsPage() {
  const { api } = useAdminAuth();
  const { refreshConfig } = usePublicConfig();

  const [items, setItems] = useState<Supplement[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [brands, setBrands] = useState<string[]>([]);
  const [globalShowPrices, setGlobalShowPrices] = useState<boolean>(true);
  const [togglingGlobalPrices, setTogglingGlobalPrices] = useState(false);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [brand, setBrand] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Supplement | null>(null);
  const [formName, setFormName] = useState('');
  const [formBrand, setFormBrand] = useState('');
  const [formCategoryId, setFormCategoryId] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formVariantLabel, setFormVariantLabel] = useState('Flavor');
  const [formPrice, setFormPrice] = useState('');
  const [formShowPrice, setFormShowPrice] = useState(true);
  const [formActive, setFormActive] = useState(true);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [draftVariants, setDraftVariants] = useState<DraftVariant[]>([]);
  const [deletedVariantIds, setDeletedVariantIds] = useState<number[]>([]);
  const [modalError, setModalError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    Promise.all([api.getCategories(), api.getStores(), api.getSettings()])
      .then(([catRes, stRes, setRes]) => {
        setCategories(catRes.items);
        setStores(stRes.items);
        setGlobalShowPrices(setRes.showPrices);
      })
      .catch(() => {});
  }, [api]);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getSupplements({
        page,
        limit: 25,
        q: debouncedQ,
        categoryId,
        brand,
        status,
      });
      setItems(res.items);
      setBrands(res.brands);
      setTotal(res.pagination.total);
      setTotalPages(res.pagination.totalPages);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to load products',
      });
    } finally {
      setLoading(false);
    }
  }, [api, page, debouncedQ, categoryId, brand, status]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const handleToggleGlobalPrices = async () => {
    const next = !globalShowPrices;
    setTogglingGlobalPrices(true);
    try {
      const res = await api.updateSettings({ showPrices: next });
      setGlobalShowPrices(res.showPrices);
      await refreshConfig();
      setBanner({
        type: 'success',
        text: `Website prices turned ${res.showPrices ? 'ON' : 'OFF'} globally.`,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update global price setting',
      });
    } finally {
      setTogglingGlobalPrices(false);
    }
  };

  const openCreateModal = () => {
    setEditing(null);
    setFormName('');
    setFormBrand('');
    setFormCategoryId(categories[0] ? String(categories[0].id) : '');
    setFormDescription('');
    setFormVariantLabel('Flavor');
    setFormPrice('');
    setFormShowPrice(true);
    setFormActive(true);
    setImageFile(null);
    setImagePreview(null);
    setDraftVariants([]);
    setDeletedVariantIds([]);
    setModalError(null);
    setModalOpen(true);
  };

  const openEditModal = (sup: Supplement) => {
    setEditing(sup);
    setFormName(sup.name);
    setFormBrand(sup.brand);
    setFormCategoryId(String(sup.category_id));
    setFormDescription(sup.description);
    setFormVariantLabel(sup.variant_label || 'Flavor');
    setFormPrice(sup.price !== null && sup.price !== undefined ? String(sup.price) : '');
    setFormShowPrice(sup.show_price !== false);
    setFormActive(sup.is_active);
    setImageFile(null);
    setImagePreview(null);
    setDeletedVariantIds([]);
    setModalError(null);
    setDraftVariants(
      (sup.variants || []).map((v, idx) => {
        const availMap: Record<number, boolean> = {};
        for (const st of stores) {
          const found = v.availability.find((a) => a.store_id === st.id);
          availMap[st.id] = Boolean(found?.is_available);
        }
        return {
          key: `existing-${v.id}`,
          id: v.id,
          name: v.name,
          price: v.price !== null && v.price !== undefined ? String(v.price) : '',
          isActive: v.is_active,
          sortOrder: v.sort_order ?? idx,
          existingImageUrl: v.image_url,
          existingImageKey: v.image_key,
          imageUrlInput:
            v.image_key && /^https?:\/\//i.test(v.image_key) ? v.image_key : '',
          imageFile: null,
          previewUrl: null,
          availability: availMap,
        };
      })
    );
    setModalOpen(true);
  };

  const addDraftVariant = () => {
    const defaultAvail: Record<number, boolean> = {};
    for (const st of stores) {
      defaultAvail[st.id] = false;
    }
    setDraftVariants((prev) => [
      ...prev,
      {
        key: `new-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: '',
        price: '',
        isActive: true,
        sortOrder: prev.length,
        existingImageUrl: null,
        existingImageKey: null,
        imageUrlInput: '',
        imageFile: null,
        previewUrl: null,
        availability: defaultAvail,
      },
    ]);
  };

  const updateDraftVariant = (key: string, patch: Partial<DraftVariant>) => {
    setDraftVariants((prev) => prev.map((v) => (v.key === key ? { ...v, ...patch } : v)));
  };

  const toggleDraftVariantStore = (key: string, storeId: number) => {
    setDraftVariants((prev) =>
      prev.map((v) =>
        v.key === key
          ? {
              ...v,
              availability: {
                ...v.availability,
                [storeId]: !v.availability[storeId],
              },
            }
          : v
      )
    );
  };

  const removeDraftVariant = (v: DraftVariant) => {
    if (v.previewUrl) URL.revokeObjectURL(v.previewUrl);
    if (v.id) {
      setDeletedVariantIds((prev) => [...prev, v.id!]);
    }
    setDraftVariants((prev) => prev.filter((item) => item.key !== v.key));
  };

  const handleMainImageChange = (file: File | null) => {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(file);
    setImagePreview(file ? URL.createObjectURL(file) : null);
  };

  const handleVariantImageChange = (key: string, file: File | null) => {
    setDraftVariants((prev) =>
      prev.map((v) => {
        if (v.key !== key) return v;
        if (v.previewUrl) URL.revokeObjectURL(v.previewUrl);
        return {
          ...v,
          imageFile: file,
          previewUrl: file ? URL.createObjectURL(file) : null,
          removeExistingImage: file ? false : v.removeExistingImage,
        };
      })
    );
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBanner(null);
    setModalError(null);

    try {
      const trimmedName = formName.trim();
      const duplicateInList = items.find(
        (sup) =>
          sup.name.trim().toLowerCase() === trimmedName.toLowerCase() &&
          (!editing || sup.id !== editing.id)
      );
      if (duplicateInList) {
        setModalError(
          `A product named "${duplicateInList.name}" already exists. Duplicate product names are not allowed.`
        );
        setSaving(false);
        return;
      }

      const payload = {
        name: trimmedName,
        brand: formBrand.trim(),
        category_id: Number(formCategoryId),
        description: formDescription.trim(),
        variant_label: formVariantLabel.trim() || 'Flavor',
        price: parsePriceIdr(formPrice),
        show_price: formShowPrice,
        is_active: formActive,
      };

      let savedId: number;
      if (editing) {
        const res = await api.updateSupplement(editing.id, payload);
        savedId = res.item.id;
      } else {
        const res = await api.createSupplement(payload);
        savedId = res.item.id;
      }

      if (imageFile) {
        await api.uploadImage(savedId, imageFile);
      }

      // Delete removed variants
      for (const vid of deletedVariantIds) {
        await api.deleteVariant(savedId, vid);
      }

      // Create or update variants + photos + store availability
      for (let i = 0; i < draftVariants.length; i++) {
        const dv = draftVariants[i];
        const trimmedName = dv.name.trim();
        if (!trimmedName) continue;

        const availUpdates = stores.map((st) => ({
          store_id: st.id,
          is_available: Boolean(dv.availability[st.id]),
        }));

        if (dv.id) {
          const trimmedUrl = dv.imageUrlInput.trim();
          const existingIsExternal = Boolean(
            dv.existingImageKey && /^https?:\/\//i.test(dv.existingImageKey)
          );
          const variantPayload: {
            name: string;
            price: number | null;
            sort_order: number;
            is_active: boolean;
            image_url?: string | null;
          } = {
            name: trimmedName,
            price: parsePriceIdr(dv.price),
            sort_order: i,
            is_active: dv.isActive,
          };
          if (trimmedUrl && isValidImageUrl(trimmedUrl) && !dv.imageFile) {
            variantPayload.image_url = trimmedUrl;
          } else if (dv.removeExistingImage && !dv.imageFile && !trimmedUrl) {
            variantPayload.image_url = null;
          } else if (existingIsExternal && !trimmedUrl && !dv.imageFile) {
            variantPayload.image_url = null;
          }
          await api.updateVariant(savedId, dv.id, variantPayload);
          if (dv.imageFile) {
            await api.uploadVariantImage(savedId, dv.id, dv.imageFile);
          }
          if (availUpdates.length > 0) {
            await api.updateVariantAvailability(savedId, dv.id, availUpdates);
          }
        } else {
          const trimmedUrl = dv.imageUrlInput.trim();
          const createdRes = await api.createVariant(savedId, {
            name: trimmedName,
            price: parsePriceIdr(dv.price),
            image_url:
              !dv.imageFile && trimmedUrl && isValidImageUrl(trimmedUrl)
                ? trimmedUrl
                : null,
            sort_order: i,
            is_active: dv.isActive,
            availability: availUpdates,
          });
          if (dv.imageFile && createdRes.variant) {
            await api.uploadVariantImage(savedId, createdRes.variant.id, dv.imageFile);
          }
        }
      }

      setModalOpen(false);
      setBanner({
        type: 'success',
        text: editing
          ? 'Supplement and variants updated successfully.'
          : 'Supplement created successfully!',
      });
      await loadProducts();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save supplement';
      setModalError(msg);
      setBanner({
        type: 'error',
        text: msg,
      });
      await loadProducts();
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveImage = async (id: number) => {
    try {
      await api.deleteImage(id);
      setBanner({ type: 'success', text: 'Product image removed.' });
      await loadProducts();
      if (editing && editing.id === id) {
        setEditing({ ...editing, image_key: null, image_url: null });
      }
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to remove image',
      });
    }
  };

  const handleArchiveOrDelete = async (sup: Supplement, permanent: boolean) => {
    const confirmMsg = permanent
      ? `Permanently delete "${sup.name}" and all its variants? This cannot be undone.`
      : `Archive "${sup.name}"? It will be hidden from the public catalog.`;
    if (!window.confirm(confirmMsg)) return;

    try {
      await api.deleteSupplement(sup.id, permanent);
      setBanner({
        type: 'success',
        text: permanent ? 'Supplement permanently deleted.' : 'Supplement archived.',
      });
      await loadProducts();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Action failed',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Product Management</h1>
          <p className="text-sm text-slate-500">
            Add products, flavors/variants with photos, store availability, and optional pricing.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={togglingGlobalPrices}
            onClick={handleToggleGlobalPrices}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
              globalShowPrices
                ? 'border-emerald-300 bg-emerald-50 text-[#0F5C4D] hover:bg-emerald-100'
                : 'border-slate-300 bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {globalShowPrices ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            <span>Prices Globally: {globalShowPrices ? 'ON' : 'OFF'}</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0F5C4D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0B473B] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Supplement
          </button>
        </div>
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

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="sm:col-span-4 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search name or brand..."
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-[#0F5C4D] focus:outline-none"
          />
        </div>
        <div className="sm:col-span-3">
          <select
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-xl border border-slate-200 py-2 px-3 text-sm"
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
            className="w-full rounded-xl border border-slate-200 py-2 px-3 text-sm"
          >
            <option value="">All Brands</option>
            {brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-xl border border-slate-200 py-2 px-3 text-sm"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="archived">Archived</option>
          </select>
        </div>
      </div>

      {/* Products Table */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-600">
                <th className="py-3.5 px-4">Product</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Price</th>
                <th className="py-3.5 px-4">Available Stores</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Loading products...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No supplements found.
                  </td>
                </tr>
              ) : (
                items.map((sup) => {
                  const availCount = sup.availability.filter((a) => a.is_available).length;
                  const variantCount = sup.variants?.length || 0;
                  const thumb =
                    sup.image_url ||
                    sup.variants?.find((v) => v.image_url)?.image_url ||
                    DEFAULT_IMAGE;

                  return (
                    <tr key={sup.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={thumb}
                            alt={sup.name}
                            className="h-11 w-11 rounded-lg border border-slate-200 object-contain bg-[#F7FBF9] p-1 shrink-0"
                          />
                          <div>
                            <p className="font-semibold text-slate-900">{sup.name}</p>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                              <span>{sup.brand}</span>
                              {variantCount > 0 && (
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
                                  {variantCount}{' '}
                                  {variantCount === 1
                                    ? sup.variant_label || 'Flavor'
                                    : `${sup.variant_label || 'Flavor'}s`}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600">{sup.category_name}</td>
                      <td className="py-3 px-4">
                        <div className="flex flex-col gap-0.5">
                          <span className="font-medium text-slate-800">
                            {sup.price !== null ? formatPriceIdr(sup.price) : '—'}
                          </span>
                          <span
                            className={`text-[11px] font-semibold ${
                              globalShowPrices && sup.show_price
                                ? 'text-emerald-700'
                                : 'text-slate-400'
                            }`}
                          >
                            {!globalShowPrices
                              ? 'Hidden (Global OFF)'
                              : sup.show_price
                                ? 'Visible'
                                : 'Hidden'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="rounded-full bg-[#E6F4F0] px-2.5 py-1 text-xs font-semibold text-[#0F5C4D]">
                          {availCount} / {sup.availability.length} stores
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            sup.is_active
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {sup.is_active ? 'Active' : 'Archived'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(sup)}
                            title="Edit supplement"
                            className="rounded-lg p-2 text-slate-600 hover:bg-emerald-50 hover:text-[#0F5C4D] cursor-pointer"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          {sup.is_active && (
                            <button
                              type="button"
                              onClick={() => handleArchiveOrDelete(sup, false)}
                              title="Archive supplement"
                              className="rounded-lg p-2 text-slate-600 hover:bg-amber-50 hover:text-amber-700 cursor-pointer"
                            >
                              <Archive className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleArchiveOrDelete(sup, true)}
                            title="Permanently delete"
                            className="rounded-lg p-2 text-slate-600 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
          <span>
            Showing {items.length} of {total} products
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

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="my-6 w-full max-w-3xl rounded-3xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {editing ? 'Edit Supplement' : 'Add New Supplement'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-5">
              {modalError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                  {modalError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => {
                      setFormName(e.target.value);
                      if (modalError) setModalError(null);
                    }}
                    placeholder="e.g., BPI Sports ISO HD"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#0F5C4D] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Brand *
                  </label>
                  <input
                    type="text"
                    required
                    value={formBrand}
                    onChange={(e) => setFormBrand(e.target.value)}
                    placeholder="e.g., BPI Sports"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#0F5C4D] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category *
                  </label>
                  <select
                    required
                    value={formCategoryId}
                    onChange={(e) => setFormCategoryId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#0F5C4D] focus:outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description (Optional)
                </label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Product details or container information..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#0F5C4D] focus:outline-none"
                />
              </div>

              {/* Pricing Section */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
                    <Tag className="h-3.5 w-3.5 text-[#0F5C4D]" />
                    Price Settings (IDR)
                  </span>
                  {!globalShowPrices && (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                      Global Prices are currently OFF
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Base Price (Rp)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formPrice}
                      onChange={(e) => setFormPrice(e.target.value)}
                      placeholder="e.g., 630000"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-[#0F5C4D] focus:outline-none"
                    />
                    {formPrice && parsePriceIdr(formPrice) !== null && (
                      <p className="mt-1 text-[11px] text-slate-500">
                        Preview: <strong>{formatPriceIdr(parsePriceIdr(formPrice))}</strong>
                      </p>
                    )}
                  </div>
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer pt-4">
                    <input
                      type="checkbox"
                      checked={formShowPrice}
                      onChange={(e) => setFormShowPrice(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-[#0F5C4D]"
                    />
                    <span>Show price for this product</span>
                  </label>
                </div>
              </div>

              {/* Main Product Image */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Main Product Image (JPEG, PNG, WebP up to 5 MB)
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  {(imagePreview || editing?.image_url) && (
                    <img
                      src={imagePreview || editing?.image_url || DEFAULT_IMAGE}
                      alt="Product preview"
                      className="h-14 w-14 rounded-xl border border-slate-200 bg-[#F7FBF9] object-contain p-1"
                    />
                  )}
                  <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer">
                    <ImagePlus className="h-4 w-4 text-[#0F5C4D]" />
                    <span>{imageFile ? imageFile.name : 'Choose Main Image'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => handleMainImageChange(e.target.files?.[0] || null)}
                      className="hidden"
                    />
                  </label>
                  {editing?.image_key && !imageFile && (
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(editing.id)}
                      className="text-xs font-medium text-red-600 hover:underline cursor-pointer"
                    >
                      Remove current image
                    </button>
                  )}
                </div>
              </div>

              {/* Variants / Flavors Manager */}
              <div className="rounded-2xl border border-emerald-200 bg-[#F4FBF8] p-4 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div className="flex-1 max-w-xs">
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#0F5C4D] mb-1">
                      Variant Label (shown on detail page)
                    </label>
                    <input
                      type="text"
                      value={formVariantLabel}
                      onChange={(e) => setFormVariantLabel(e.target.value)}
                      placeholder="e.g., Flavor, Rasa, Type, Size"
                      className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-sm focus:border-[#0F5C4D] focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={addDraftVariant}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F5C4D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0B473B] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add {formVariantLabel || 'Variant'}
                  </button>
                </div>

                {draftVariants.length === 0 ? (
                  <p className="text-xs text-slate-600">
                    No variants added yet. Add flavors/types above so customers can pick one from a
                    dropdown and see its photo &amp; store availability.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {draftVariants.map((dv, idx) => {
                      const vThumb =
                        dv.previewUrl || (!dv.removeExistingImage ? dv.existingImageUrl : null);

                      return (
                        <div
                          key={dv.key}
                          className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                              #{idx + 1} {formVariantLabel || 'Variant'}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeDraftVariant(dv)}
                              title="Remove variant"
                              className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
                            <div className="sm:col-span-5">
                              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                Name *
                              </label>
                              <input
                                type="text"
                                required
                                value={dv.name}
                                onChange={(e) =>
                                  updateDraftVariant(dv.key, { name: e.target.value })
                                }
                                placeholder="e.g., Vanilla Cookie"
                                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-[#0F5C4D] focus:outline-none"
                              />
                            </div>
                            <div className="sm:col-span-4">
                              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                Price Override (Rp, optional)
                              </label>
                              <input
                                type="text"
                                inputMode="numeric"
                                value={dv.price}
                                onChange={(e) =>
                                  updateDraftVariant(dv.key, { price: e.target.value })
                                }
                                placeholder="Same as base price"
                                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-[#0F5C4D] focus:outline-none"
                              />
                            </div>
                            <div className="sm:col-span-3 pt-5">
                              <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={dv.isActive}
                                  onChange={(e) =>
                                    updateDraftVariant(dv.key, { isActive: e.target.checked })
                                  }
                                  className="h-3.5 w-3.5 rounded border-slate-300 text-[#0F5C4D]"
                                />
                                <span>Active</span>
                              </label>
                            </div>
                          </div>

                          {/* Variant Photo (Upload File or External URL) */}
                          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                            <div className="flex items-center gap-2.5 shrink-0">
                              {(dv.previewUrl ||
                                (dv.imageUrlInput && isValidImageUrl(dv.imageUrlInput.trim())
                                  ? dv.imageUrlInput.trim()
                                  : null) ||
                                (!dv.removeExistingImage ? dv.existingImageUrl : null)) && (
                                <img
                                  src={
                                    dv.previewUrl ||
                                    (dv.imageUrlInput && isValidImageUrl(dv.imageUrlInput.trim())
                                      ? dv.imageUrlInput.trim()
                                      : null) ||
                                    dv.existingImageUrl ||
                                    DEFAULT_IMAGE
                                  }
                                  alt={dv.name || 'Variant'}
                                  className="h-12 w-12 rounded-lg border border-slate-200 bg-[#F7FBF9] object-contain p-0.5"
                                />
                              )}
                              <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer">
                                <ImagePlus className="h-3.5 w-3.5 text-[#0F5C4D]" />
                                <span>{dv.imageFile ? dv.imageFile.name : 'Upload Photo'}</span>
                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp"
                                  onChange={(e) =>
                                    handleVariantImageChange(dv.key, e.target.files?.[0] || null)
                                  }
                                  className="hidden"
                                />
                              </label>
                            </div>
                            <input
                              type="url"
                              value={dv.imageUrlInput}
                              onChange={(e) =>
                                updateDraftVariant(dv.key, {
                                  imageUrlInput: e.target.value,
                                  removeExistingImage: false,
                                })
                              }
                              placeholder="...or paste image URL (https://...)"
                              className="flex-1 min-w-[180px] rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-[#0F5C4D] focus:outline-none"
                            />
                            {vThumb && !dv.imageFile && dv.existingImageKey && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateDraftVariant(dv.key, {
                                    removeExistingImage: true,
                                    imageUrlInput: '',
                                  })
                                }
                                className="text-[11px] font-medium text-red-600 hover:underline cursor-pointer shrink-0"
                              >
                                Remove photo
                              </button>
                            )}
                          </div>

                          {/* Per-Variant 5-Store Availability */}
                          <div>
                            <p className="text-[11px] font-semibold text-slate-600 mb-1.5">
                              Available at stores:
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {stores.map((st) => {
                                const checked = Boolean(dv.availability[st.id]);
                                return (
                                  <button
                                    key={st.id}
                                    type="button"
                                    onClick={() => toggleDraftVariantStore(dv.key, st.id)}
                                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors cursor-pointer ${
                                      checked
                                        ? 'border-emerald-300 bg-[#E6F4F0] text-[#0F5C4D]'
                                        : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100'
                                    }`}
                                  >
                                    {checked ? '✓ ' : ''}
                                    {st.name.replace(/^Smokey's\s+/i, '')}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formActive}
                  onChange={(e) => setFormActive(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#0F5C4D]"
                />
                <span>Active (visible in public catalog)</span>
              </label>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#0F5C4D] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0B473B] disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Supplement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
