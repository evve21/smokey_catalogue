import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  ExternalLink,
  Flame,
  MapPin,
  MessageCircle,
  Search,
  Store as StoreIcon,
} from 'lucide-react';
import type { Category, Store, Supplement } from '../../shared/types';
import { ProductCard } from '../components/ProductCard';
import { ProductCardSkeleton } from '../components/ProductCardSkeleton';
import { PublicLayout } from '../components/PublicLayout';
import { usePublicConfig } from '../context/PublicConfigContext';
import { publicApi } from '../lib/api';

const PREVIEW_FAQS = [
  {
    q: 'How can I check product availability?',
    a: 'Use the search bar or browse our Supplements page to filter by store location. Each product page lists every Smokey’s branch where it is currently available.',
  },
  {
    q: 'Is the website showing real-time stock quantities?',
    a: 'No. Our catalog displays store availability status (Available or Unavailable) rather than exact unit counts. For specific quantity inquiries, message us on WhatsApp.',
  },
  {
    q: 'Does every store carry the same products?',
    a: 'Availability varies across our five Bali locations depending on local demand and restocking schedules. Checking the catalog before visiting helps you find the right branch.',
  },
];

export function HomePage() {
  const navigate = useNavigate();
  const { config, getGeneralWhatsAppUrl } = usePublicConfig();
  const [searchQuery, setSearchQuery] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [featured, setFeatured] = useState<Supplement[]>([]);
  const [loading, setLoading] = useState(true);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      publicApi.getCategories(),
      publicApi.getStores(),
      publicApi.getSupplements({ limit: 8, sort: 'newest' }),
    ])
      .then(([catRes, storeRes, supRes]) => {
        if (!mounted) return;
        setCategories(catRes.items);
        setStores(storeRes.items);
        setFeatured(supRes.items);
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    navigate(trimmed ? `/catalog?q=${encodeURIComponent(trimmed)}` : '/catalog');
  };

  return (
    <PublicLayout>
      {/* Hero Section — Monster Comic Poster Style */}
      <section className="relative overflow-hidden halftone-red border-b-[3px] border-[#111111]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="mx-auto max-w-3xl text-center animate-fade-up">
            {/* Comic Badge */}
            <div className="inline-flex items-center gap-2 -rotate-1 rounded-lg border-2 border-[#111111] bg-[#FACC15] px-4 py-1.5 text-xs font-black uppercase tracking-widest text-[#111111] shadow-[3px_3px_0px_#111111] mb-6">
              <Flame className="h-4 w-4 text-[#D92323]" />
              {config.storeBrandName} • 5 Bali Stores
            </div>

            <h1 className="font-comic text-5xl sm:text-6xl lg:text-7xl uppercase tracking-wide text-[#FAF6EC] comic-text-stroke leading-[1.02]">
              Find the Supplements You Need.
            </h1>

            <p className="mt-5 mx-auto max-w-2xl rounded-xl border-2 border-[#111111] bg-[#FAF6EC] px-5 py-3 text-sm sm:text-base font-semibold text-[#111111] shadow-[4px_4px_0px_#111111]">
              Explore our supplement catalog and check product availability across our five store
              locations in Bali.
            </p>

            {/* Prominent Comic Search Bar */}
            <form onSubmit={handleSearch} className="mt-8 mx-auto max-w-2xl">
              <div className="comic-panel flex flex-col sm:flex-row gap-2.5 rounded-2xl bg-white p-2.5">
                <div className="relative flex-1 flex items-center">
                  <Search className="absolute left-3.5 h-5 w-5 text-[#111111] pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search Whey, Creatine, Vitamins, or Brand..."
                    className="w-full rounded-xl bg-transparent py-3 pl-11 pr-4 text-sm sm:text-base font-medium text-[#111111] placeholder:text-neutral-500 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="comic-btn inline-flex items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-6 py-3 text-sm font-black uppercase tracking-wider text-[#111111] hover:bg-[#fde047] cursor-pointer"
                >
                  Search Catalog
                </button>
              </div>
            </form>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-4">
              <Link
                to="/catalog"
                className="comic-btn inline-flex items-center gap-2 rounded-xl bg-[#111111] px-6 py-3 text-sm font-black uppercase tracking-wider text-[#FACC15] hover:bg-neutral-900"
              >
                Explore Supplements
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#locations"
                className="comic-btn inline-flex items-center gap-2 rounded-xl bg-[#FAF6EC] px-6 py-3 text-sm font-black uppercase tracking-wider text-[#111111] hover:bg-white"
              >
                <MapPin className="h-4 w-4 text-[#D92323]" />
                View 5 Bali Stores
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Store Ethos Banner */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="comic-panel rounded-2xl bg-[#FACC15] p-6 sm:p-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <span className="inline-block rounded-md border-2 border-[#111111] bg-[#111111] px-2.5 py-0.5 text-[11px] font-black uppercase tracking-widest text-[#FACC15] mb-2">
              In-Store Experience Since 2021
            </span>
            <h2 className="font-display text-2xl font-black uppercase text-[#111111]">
              Real People. Real Stores. Zero Guesswork.
            </h2>
            <p className="mt-2 text-sm sm:text-base font-medium leading-relaxed text-[#111111]/90">
              At {config.storeBrandName}, we believe in real human connection in our shops across
              Canggu, Tumbak Bayuh, Babakan, Umalas, and Kedungu. Check which branch has your
              supplement ready before you swing by.
            </p>
          </div>
          <a
            href={getGeneralWhatsAppUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="comic-btn inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#1B7A43] px-5 py-3 text-xs sm:text-sm font-black uppercase tracking-wider text-white hover:bg-[#156235]"
          >
            <MessageCircle className="h-4 w-4" />
            Ask Our Team on WhatsApp
          </a>
        </div>
      </section>

      {/* Product Categories */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between mb-6">
          <div>
            <h2 className="font-comic text-3xl sm:text-4xl uppercase tracking-wide text-[#111111]">
              Browse by Category
            </h2>
            <p className="mt-1 text-sm font-medium text-neutral-600">
              Jump straight to the supplement type you are looking for.
            </p>
          </div>
          <Link
            to="/catalog"
            className="text-xs sm:text-sm font-black uppercase tracking-wide text-[#D92323] hover:underline hidden sm:inline-flex items-center gap-1"
          >
            View All <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={`/catalog?category=${encodeURIComponent(cat.slug)}`}
              className="comic-card group flex items-center justify-between rounded-xl bg-white p-4 hover:bg-[#FACC15]"
            >
              <div>
                <h3 className="font-display text-sm font-bold text-[#111111]">{cat.name}</h3>
                <p className="mt-0.5 text-xs font-semibold text-neutral-600 group-hover:text-[#111111]">
                  {cat.supplement_count ?? 0} products
                </p>
              </div>
              <ArrowRight className="h-4 w-4 text-[#D92323] transition-transform group-hover:translate-x-0.5 group-hover:text-[#111111]" />
            </Link>
          ))}
        </div>
      </section>

      {/* Recently Added Products */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between mb-6">
          <div>
            <h2 className="font-comic text-3xl sm:text-4xl uppercase tracking-wide text-[#111111]">
              Recently Added Supplements
            </h2>
            <p className="mt-1 text-sm font-medium text-neutral-600">
              Live from our database with current store availability.
            </p>
          </div>
          <Link
            to="/catalog"
            className="inline-flex items-center gap-1 text-xs sm:text-sm font-black uppercase tracking-wide text-[#D92323] hover:underline"
          >
            Full Catalog <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {featured.map((item) => (
              <ProductCard key={item.id} supplement={item} />
            ))}
          </div>
        )}
      </section>

      {/* Five Store Locations */}
      <section
        id="locations"
        className="halftone-bg border-y-[3px] border-[#111111] bg-[#EFE8D5] py-16"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <span className="inline-block rounded-md border-2 border-[#111111] bg-[#D92323] px-3 py-0.5 text-xs font-black uppercase tracking-widest text-white mb-2">
              5 Physical Locations
            </span>
            <h2 className="font-comic text-3xl sm:text-5xl uppercase tracking-wide text-[#111111]">
              Our Bali Store Locations
            </h2>
            <p className="mt-2 text-sm sm:text-base font-medium text-neutral-700">
              Pick any branch below to see what supplements are currently available there.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {stores.map((store) => (
              <div
                key={store.id}
                className="comic-card flex flex-col justify-between rounded-2xl bg-white p-6"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#111111] bg-[#FACC15] text-[#111111]">
                      <StoreIcon className="h-5 w-5" />
                    </div>
                    <span className="rounded-md border border-[#111111] bg-[#DCFCE7] px-2.5 py-1 text-xs font-black uppercase text-[#14532D]">
                      {store.available_count ?? 0} available
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-black text-[#111111]">{store.name}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-neutral-600">{store.address}</p>
                </div>

                <div className="mt-5 pt-4 border-t-2 border-neutral-100 flex items-center justify-between gap-3">
                  <Link
                    to={`/catalog?store=${encodeURIComponent(store.slug)}`}
                    className="text-xs font-black uppercase tracking-wide text-[#D92323] hover:underline inline-flex items-center gap-1"
                  >
                    Browse Stock <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  {store.maps_url && (
                    <a
                      href={store.maps_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-neutral-600 hover:text-[#111111]"
                    >
                      Google Maps <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Preview & Contact Section */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-comic text-3xl uppercase tracking-wide text-[#111111]">
                Frequently Asked Questions
              </h2>
              <Link
                to="/faq"
                className="text-xs font-black uppercase tracking-wide text-[#D92323] hover:underline"
              >
                All FAQs
              </Link>
            </div>

            <div className="space-y-3">
              {PREVIEW_FAQS.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={idx}
                    className="rounded-xl border-2 border-[#111111] bg-white shadow-[3px_3px_0px_#111111] overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between px-5 py-4 text-left text-sm sm:text-base font-bold text-[#111111] hover:bg-[#FAF6EC] cursor-pointer"
                    >
                      <span>{faq.q}</span>
                      <ChevronDown
                        className={`h-4 w-4 text-[#D92323] transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 text-sm leading-relaxed text-neutral-700 border-t border-neutral-200 pt-3">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="comic-panel h-full rounded-2xl halftone-red p-8 text-white flex flex-col justify-between">
              <div>
                <span className="inline-block rounded-md border-2 border-[#111111] bg-[#FACC15] px-3 py-1 text-xs font-black uppercase tracking-wider text-[#111111]">
                  Need Assistance?
                </span>
                <h2 className="font-comic mt-4 text-3xl sm:text-4xl uppercase tracking-wide text-[#FAF6EC] comic-text-stroke">
                  Got a Question About a Supplement?
                </h2>
                <p className="mt-3 text-sm font-medium leading-relaxed text-white/95">
                  Message our team on WhatsApp to check product details or confirm availability at
                  your nearest Smokey&apos;s location.
                </p>
              </div>
              <div className="mt-8">
                <a
                  href={getGeneralWhatsAppUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="comic-btn inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-5 py-3.5 text-sm font-black uppercase tracking-wider text-[#111111] hover:bg-[#fde047]"
                >
                  <MessageCircle className="h-5 w-5 text-[#1B7A43]" />
                  Chat With Us on WhatsApp
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
