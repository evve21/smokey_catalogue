import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from './components/AdminLayout';
import { AdminAuthProvider } from './context/AdminAuthContext';
import { PublicConfigProvider } from './context/PublicConfigContext';
import { CatalogPage } from './pages/CatalogPage';
import { FaqPage } from './pages/FaqPage';
import { HomePage } from './pages/HomePage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { AdminAvailabilityPage } from './pages/admin/AdminAvailabilityPage';
import { AdminCategoriesPage } from './pages/admin/AdminCategoriesPage';
import { AdminImportExportPage } from './pages/admin/AdminImportExportPage';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminProductsPage } from './pages/admin/AdminProductsPage';
import { AdminStoresPage } from './pages/admin/AdminStoresPage';

export function App() {
  return (
    <BrowserRouter>
      <PublicConfigProvider>
        <AdminAuthProvider>
          <Routes>
            {/* Public Website */}
            <Route path="/" element={<HomePage />} />
            <Route path="/catalog" element={<CatalogPage />} />
            <Route path="/supplements/:slug" element={<ProductDetailPage />} />
            <Route path="/faq" element={<FaqPage />} />

            {/* Admin Dashboard (hidden from public navigation) */}
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminOverviewPage />} />
              <Route path="availability" element={<AdminAvailabilityPage />} />
              <Route path="products" element={<AdminProductsPage />} />
              <Route path="categories" element={<AdminCategoriesPage />} />
              <Route path="stores" element={<AdminStoresPage />} />
              <Route path="import-export" element={<AdminImportExportPage />} />
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AdminAuthProvider>
      </PublicConfigProvider>
    </BrowserRouter>
  );
}

export default App;
