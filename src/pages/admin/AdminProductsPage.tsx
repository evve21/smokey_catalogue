import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Edit3,
  ImagePlus,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { Category, Supplement } from '../../../shared/types';
import { useAdminAuth } from '../../context/AdminAuthContext';

const DEFAULT_IMAGE = '/images/default-supplement.svg';

export function AdminProductsPage() {
  const { api } = useAdminAuth();

  const [items, setItems] = useState<Supplement[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<string[]>([]);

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
  const [formActive, setFormActive] = useState(true);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    api.getCategories().then((r) => setCategories(r.items)).catch(() => {});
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

  const openCreateModal = () => {
    setEditing(null);
    setFormName('');
    setFormBrand('');
    setFormCategoryId(categories[0] ? String(categories[0].id) : '');
    setFormDescription('');
    setFormActive(true);
    setImageFile(null);
    setModalOpen(true);
  };

  const openEditModal = (sup: Supplement) => {
    setEditing(sup);
    setFormName(sup.name);
    setFormBrand(sup.brand);
    setFormCategoryId(String(sup.category_id));
    setFormDescription(sup.description);
    setFormActive(sup.is_active);
    setImageFile(null);
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBanner(null);

    try {
      const payload = {
        name: formName.trim(),
        brand: formBrand.trim(),
        category_id: Number(formCategoryId),
        description: formDescription.trim(),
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

      setModalOpen(false);
      setBanner({
        type: 'success',
        text: editing
          ? 'Supplement updated successfully.'
          : 'Supplement created! Availability initialized to Unavailable across all 5 stores.',
      });
      await loadProducts();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save supplement',
      });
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
      ? `Permanently delete "${sup.name}"? This cannot be undone.`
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
            Add, edit, upload images, or archive supplements in your catalog.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0F5C4D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0B473B] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Add Supplement
        </button>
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
                <th className="py-3.5 px-4">Available Stores</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    Loading products...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    No supplements found.
                  </td>
                </tr>
              ) : (
                items.map((sup) => {
                  const availCount = sup.availability.filter((a) => a.is_available).length;
                  return (
                    <tr key={sup.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={sup.image_url || DEFAULT_IMAGE}
                            alt={sup.name}
                            className="h-11 w-11 rounded-lg border border-slate-200 object-contain bg-[#F7FBF9] p-1 shrink-0"
                          />
                          <div>
                            <p className="font-semibold text-slate-900">{sup.name}</p>
                            <p className="text-xs text-slate-500">{sup.brand}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600">{sup.category_name}</td>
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {editing ? 'Edit Supplement' : 'Add New Supplement'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Product Name *
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g., Gold Standard 100% Whey"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#0F5C4D] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Brand *
                  </label>
                  <input
                    type="text"
                    required
                    value={formBrand}
                    onChange={(e) => setFormBrand(e.target.value)}
                    placeholder="e.g., Optimum Nutrition"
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
                  rows={3}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Product details, flavor, or container information..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#0F5C4D] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Product Image (JPEG, PNG, WebP up to 5 MB)
                </label>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer">
                    <ImagePlus className="h-4 w-4 text-[#0F5C4D]" />
                    <span>{imageFile ? imageFile.name : 'Choose Image File'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => setImageFile(e.target.files?.[0] || null)}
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
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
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
