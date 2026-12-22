import type {
  AdminUser,
  Category,
  CsvImportResponse,
  DashboardSummary,
  PaginatedSupplementsResponse,
  PublicConfig,
  Store,
  Supplement,
} from '../../shared/types';

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    ...init,
  });

  const data = (await res.json().catch(() => null)) as T & {
    error?: string;
    details?: unknown;
  } | null;

  if (!res.ok) {
    throw new ApiError(
      data?.error || `Request failed with status ${res.status}`,
      res.status,
      data?.details
    );
  }

  return data as T;
}

export const publicApi = {
  getConfig: () => requestJson<PublicConfig>('/api/public/config'),
  getCategories: () => requestJson<{ items: Category[] }>('/api/public/categories'),
  getStores: () => requestJson<{ items: Store[] }>('/api/public/stores'),
  getSupplements: (params: {
    page?: number;
    limit?: number;
    q?: string;
    category?: string;
    store?: string;
    availableOnly?: boolean;
    sort?: string;
  }) => {
    const sp = new URLSearchParams();
    if (params.page) sp.set('page', String(params.page));
    if (params.limit) sp.set('limit', String(params.limit));
    if (params.q) sp.set('q', params.q);
    if (params.category) sp.set('category', params.category);
    if (params.store) sp.set('store', params.store);
    if (params.availableOnly) sp.set('availableOnly', 'true');
    if (params.sort) sp.set('sort', params.sort);
    return requestJson<PaginatedSupplementsResponse>(`/api/public/supplements?${sp.toString()}`);
  },
  getSupplementBySlug: (slug: string) =>
    requestJson<{ item: Supplement }>(`/api/public/supplements/${encodeURIComponent(slug)}`),
};

export function createAdminApi(getCsrfToken: () => string) {
  const mutatingHeaders = () => ({
    'Content-Type': 'application/json',
    'X-CSRF-Token': getCsrfToken(),
  });

  return {
    login: (email: string, password: string) =>
      requestJson<{ user: AdminUser; csrfToken: string }>('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      }),
    logout: () =>
      requestJson<{ ok: boolean }>('/api/admin/auth/logout', {
        method: 'POST',
      }),
    me: () => requestJson<{ user: AdminUser; csrfToken: string }>('/api/admin/auth/me'),
    getDashboard: () => requestJson<DashboardSummary>('/api/admin/dashboard'),
    getSupplements: (params: {
      page?: number;
      limit?: number;
      q?: string;
      categoryId?: string;
      brand?: string;
      status?: string;
    }) => {
      const sp = new URLSearchParams();
      if (params.page) sp.set('page', String(params.page));
      if (params.limit) sp.set('limit', String(params.limit));
      if (params.q) sp.set('q', params.q);
      if (params.categoryId) sp.set('categoryId', params.categoryId);
      if (params.brand) sp.set('brand', params.brand);
      if (params.status) sp.set('status', params.status);
      return requestJson<PaginatedSupplementsResponse & { brands: string[] }>(
        `/api/admin/supplements?${sp.toString()}`
      );
    },
    createSupplement: (payload: {
      name: string;
      brand: string;
      category_id: number;
      description: string;
      is_active: boolean;
    }) =>
      requestJson<{ item: Supplement }>('/api/admin/supplements', {
        method: 'POST',
        headers: mutatingHeaders(),
        body: JSON.stringify(payload),
      }),
    updateSupplement: (
      id: number,
      payload: {
        name: string;
        brand: string;
        category_id: number;
        description: string;
        is_active: boolean;
      }
    ) =>
      requestJson<{ item: Supplement }>(`/api/admin/supplements/${id}`, {
        method: 'PUT',
        headers: mutatingHeaders(),
        body: JSON.stringify(payload),
      }),
    deleteSupplement: (id: number, permanent = false) =>
      requestJson<{ ok: boolean; mode: string }>(
        `/api/admin/supplements/${id}${permanent ? '?permanent=true' : ''}`,
        {
          method: 'DELETE',
          headers: { 'X-CSRF-Token': getCsrfToken() },
        }
      ),
    uploadImage: async (id: number, file: File) => {
      const formData = new FormData();
      formData.append('image', file);
      const res = await fetch(`/api/admin/supplements/${id}/image`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-CSRF-Token': getCsrfToken() },
        body: formData,
      });
      const data = (await res.json().catch(() => null)) as {
        image_key: string;
        image_url: string;
        error?: string;
      } | null;
      if (!res.ok) {
        throw new ApiError(data?.error || 'Image upload failed', res.status);
      }
      return data!;
    },
    deleteImage: (id: number) =>
      requestJson<{ ok: boolean }>(`/api/admin/supplements/${id}/image`, {
        method: 'DELETE',
        headers: { 'X-CSRF-Token': getCsrfToken() },
      }),
    updateAvailability: (
      id: number,
      updates: Array<{ store_id: number; is_available: boolean }>
    ) =>
      requestJson<{ item: Supplement }>(`/api/admin/supplements/${id}/availability`, {
        method: 'PUT',
        headers: mutatingHeaders(),
        body: JSON.stringify({ updates }),
      }),
    getCategories: () => requestJson<{ items: Category[] }>('/api/admin/categories'),
    createCategory: (name: string) =>
      requestJson<{ item: Category }>('/api/admin/categories', {
        method: 'POST',
        headers: mutatingHeaders(),
        body: JSON.stringify({ name }),
      }),
    updateCategory: (id: number, name: string) =>
      requestJson<{ item: Category }>(`/api/admin/categories/${id}`, {
        method: 'PUT',
        headers: mutatingHeaders(),
        body: JSON.stringify({ name }),
      }),
    deleteCategory: (id: number) =>
      requestJson<{ ok: boolean }>(`/api/admin/categories/${id}`, {
        method: 'DELETE',
        headers: { 'X-CSRF-Token': getCsrfToken() },
      }),
    getStores: () => requestJson<{ items: Store[] }>('/api/admin/stores'),
    updateStore: (
      id: number,
      payload: {
        name: string;
        address: string;
        phone: string;
        maps_url: string;
        is_active: boolean;
      }
    ) =>
      requestJson<{ item: Store }>(`/api/admin/stores/${id}`, {
        method: 'PUT',
        headers: mutatingHeaders(),
        body: JSON.stringify(payload),
      }),
    importCsv: (csv: string) =>
      requestJson<CsvImportResponse>('/api/admin/import', {
        method: 'POST',
        headers: mutatingHeaders(),
        body: JSON.stringify({ csv }),
      }),
  };
}
