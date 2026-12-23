export interface Category {
  id: number;
  name: string;
  slug: string;
  created_at: string;
  supplement_count?: number;
}

export interface Store {
  id: number;
  name: string;
  slug: string;
  address: string;
  phone: string;
  maps_url: string;
  is_active: number; // 1 | 0
  created_at: string;
  updated_at: string;
  available_count?: number;
}

export interface StoreAvailability {
  store_id: number;
  store_name: string;
  store_slug: string;
  store_address: string;
  store_maps_url: string;
  is_available: boolean;
  updated_at: string | null;
  updated_by: string | null;
}

export interface SupplementVariant {
  id: number;
  supplement_id: number;
  name: string;
  price: number | null;
  image_key: string | null;
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  availability: StoreAvailability[];
}

export interface Supplement {
  id: number;
  name: string;
  slug: string;
  brand: string;
  category_id: number;
  category_name: string;
  category_slug: string;
  description: string;
  variant_label: string;
  price: number | null;
  show_price: boolean;
  image_key: string | null;
  image_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  availability: StoreAvailability[];
  variants: SupplementVariant[];
}

export interface PaginatedSupplementsResponse {
  items: Supplement[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface PublicConfig {
  whatsappNumber: string;
  storeBrandName: string;
  r2PublicUrl: string;
  showPrices: boolean;
}

export interface AdminUser {
  id: number;
  email: string;
  name: string;
}

export interface DashboardSummary {
  totalActiveSupplements: number;
  totalSupplements: number;
  totalCategories: number;
  totalActiveStores: number;
  storeAvailabilitySummary: Array<{
    store_id: number;
    store_name: string;
    is_active: boolean;
    available_count: number;
  }>;
  recentlyUpdated: Array<{
    id: number;
    name: string;
    brand: string;
    category_name: string;
    updated_at: string;
    is_active: boolean;
  }>;
}

export interface CsvImportRowResult {
  rowNumber: number;
  name: string;
  brand: string;
  status: 'created' | 'skipped' | 'error';
  message: string;
}

export interface CsvImportResponse {
  totalRows: number;
  createdCount: number;
  variantsCreatedCount?: number;
  skippedCount: number;
  errorCount: number;
  results: CsvImportRowResult[];
}
