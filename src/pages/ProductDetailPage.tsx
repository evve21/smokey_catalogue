import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  MapPin,
  MessageCircle,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import type { Supplement } from '../../shared/types';
import { PublicLayout } from '../components/PublicLayout';
import { usePublicConfig } from '../context/PublicConfigContext';
import { publicApi } from '../lib/api';

const DEFAULT_IMAGE = '/images/default-supplement.svg';

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { getProductWhatsAppUrl } = usePublicConfig();
  const [product, setProduct] = useState<Supplement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    let mounted = true;
    setLoading(true);
    setError(null);

    publicApi
      .getSupplementBySlug(slug)
      .then((res) => {
        if (mounted) setProduct(res.item);
      })
      .catch((err) => {
        if (mounted) {
          setError(err instanceof Error ? err.message : 'Supplement not found');
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [slug]);

  const availableStores = product ? product.availability.filter((a) => a.is_available) : [];

  return (
    <PublicLayout>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <Link
          to="/catalog"
          className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#111111] hover:text-[#D92323] mb-6"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Supplement Catalog
        </Link>

        {loading ? (
          <div className="grid gap-10 lg:grid-cols-2 animate-pulse">
            <div className="aspect-square rounded-2xl border-2 border-[#111111] bg-[#EFE8D5]" />
            <div className="space-y-4 py-4">
              <div className="h-4 w-28 rounded bg-neutral-200" />
              <div className="h-9 w-3/4 rounded bg-neutral-200" />
              <div className="h-24 w-full rounded bg-neutral-200" />
              <div className="h-40 w-full rounded-2xl bg-neutral-200" />
            </div>
          </div>
        ) : error || !product ? (
          <div className="comic-panel rounded-2xl bg-white p-12 text-center">
            <h1 className="font-comic text-3xl uppercase text-[#111111]">Supplement Not Found</h1>
            <p className="mt-2 text-sm text-neutral-600">
              {error || 'This product may have been archived or removed from our catalog.'}
            </p>
            <Link
              to="/catalog"
              className="comic-btn mt-6 inline-flex items-center gap-2 rounded-xl bg-[#FACC15] px-5 py-2.5 text-sm font-black uppercase text-[#111111]"
            >
              Browse Available Supplements
            </Link>
          </div>
        ) : (
          <div className="grid gap-10 lg:grid-cols-12 items-start">
            {/* Image */}
            <div className="lg:col-span-5 comic-panel rounded-2xl bg-white halftone-bg p-6 sm:p-10 aspect-square flex items-center justify-center">
              <img
                src={product.image_url || DEFAULT_IMAGE}
                alt={product.name}
                onError={(e) => {
                  const img = e.currentTarget;
                  if (!img.src.endsWith(DEFAULT_IMAGE)) {
                    img.src = DEFAULT_IMAGE;
                  }
                }}
                className="max-h-full w-full object-contain"
              />
            </div>

            {/* Info & Availability */}
            <div className="lg:col-span-7 space-y-6">
              <div>
                <div className="flex flex-wrap items-center gap-2.5 mb-2">
                  <span className="rounded-md border-2 border-[#111111] bg-[#FACC15] px-3 py-0.5 text-xs font-black uppercase text-[#111111]">
                    {product.category_name}
                  </span>
                  <span className="text-xs font-black uppercase tracking-widest text-[#D92323]">
                    {product.brand}
                  </span>
                </div>
                <h1 className="font-display text-2xl sm:text-4xl font-black text-[#111111]">
                  {product.name}
                </h1>
              </div>

              {product.description && (
                <div className="rounded-xl border-2 border-[#111111] bg-white p-4 text-sm sm:text-base leading-relaxed text-neutral-700">
                  <p>{product.description}</p>
                </div>
              )}

              {/* Store Availability Box */}
              <div className="comic-panel rounded-2xl bg-white p-5 sm:p-6">
                <h2 className="font-comic text-2xl uppercase tracking-wide text-[#111111] flex items-center gap-2 mb-4">
                  <MapPin className="h-5 w-5 text-[#D92323]" />
                  Store Availability
                </h2>

                {availableStores.length === 0 ? (
                  <div className="flex items-center gap-2.5 rounded-xl border-2 border-neutral-300 bg-neutral-100 px-4 py-3 text-sm font-semibold text-neutral-600">
                    <XCircle className="h-5 w-5 text-neutral-500 shrink-0" />
                    <span>Currently unavailable at all store locations.</span>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-xs font-black uppercase tracking-wide text-[#1B7A43] mb-2">
                      Available at {availableStores.length} of {product.availability.length} store
                      locations:
                    </p>
                    <ul className="space-y-2.5">
                      {product.availability.map((st) => (
                        <li
                          key={st.store_id}
                          className={`flex items-start justify-between gap-3 rounded-xl px-4 py-3 border-2 ${
                            st.is_available
                              ? 'bg-[#FAF6EC] border-[#111111]'
                              : 'bg-neutral-50 border-neutral-200 opacity-65'
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            {st.is_available ? (
                              <CheckCircle2 className="h-5 w-5 text-[#1B7A43] shrink-0 mt-0.5" />
                            ) : (
                              <XCircle className="h-5 w-5 text-neutral-400 shrink-0 mt-0.5" />
                            )}
                            <div>
                              <p className="text-sm font-black text-[#111111]">{st.store_name}</p>
                              <p className="text-xs text-neutral-600 mt-0.5">{st.store_address}</p>
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-1 shrink-0">
                            <span
                              className={`rounded-md border px-2.5 py-0.5 text-[11px] font-black uppercase ${
                                st.is_available
                                  ? 'border-[#111111] bg-[#DCFCE7] text-[#14532D]'
                                  : 'border-neutral-300 bg-neutral-200 text-neutral-600'
                              }`}
                            >
                              {st.is_available ? 'Available' : 'Unavailable'}
                            </span>
                            {st.is_available && st.store_maps_url && (
                              <a
                                href={st.store_maps_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#D92323] hover:underline"
                              >
                                Directions <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* WhatsApp Product-Specific Inquiry */}
              <div className="pt-1">
                <a
                  href={getProductWhatsAppUrl(product.name, product.brand)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="comic-btn inline-flex w-full sm:w-auto items-center justify-center gap-2.5 rounded-xl bg-[#1B7A43] px-7 py-4 text-sm sm:text-base font-black uppercase tracking-wider text-white hover:bg-[#156235]"
                >
                  <MessageCircle className="h-5 w-5" />
                  Ask About This Supplement
                </a>
                <p className="mt-2 text-xs font-medium text-neutral-600">
                  Opens WhatsApp with the product name and brand pre-filled for our store team.
                </p>
              </div>

              {/* Informational Disclaimer */}
              <div className="rounded-xl border-2 border-[#111111] bg-white p-4 flex items-start gap-3">
                <ShieldAlert className="h-4 w-4 text-[#D92323] shrink-0 mt-0.5" />
                <p className="text-xs leading-relaxed text-neutral-600">
                  Informational catalog only. Please consult a qualified healthcare professional for
                  personalized guidance on supplement suitability, interactions, or medical
                  conditions.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
