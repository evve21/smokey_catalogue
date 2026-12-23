import { Link } from 'react-router-dom';
import { ArrowRight, MapPin } from 'lucide-react';
import type { Supplement } from '../../shared/types';
import { formatPriceIdr } from '../../shared/validation';
import { usePublicConfig } from '../context/PublicConfigContext';

const DEFAULT_IMAGE = '/images/default-supplement.svg';

function formatVariantBadge(count: number, label: string): string {
  const clean = (label || 'Flavor').trim();
  if (count === 1) return `${count} ${clean}`;
  if (/^(flavor|flavour|type|size|variant|option|edition)$/i.test(clean)) {
    return `${count} ${clean}s`;
  }
  return `${count} ${clean}`;
}

export function ProductCard({ supplement }: { supplement: Supplement }) {
  const { config } = usePublicConfig();
  const availableStores = supplement.availability.filter((a) => a.is_available);
  const variants = supplement.variants || [];

  const priceDisplay = (() => {
    if (!config.showPrices || !supplement.show_price) return null;
    if (variants.length > 0) {
      const effectivePrices = variants
        .map((v) => v.price ?? supplement.price)
        .filter((p): p is number => p !== null && p !== undefined);
      if (effectivePrices.length === 0) return null;
      const minP = Math.min(...effectivePrices);
      const maxP = Math.max(...effectivePrices);
      if (minP !== maxP) {
        return `From ${formatPriceIdr(minP)}`;
      }
      return formatPriceIdr(minP);
    }
    if (supplement.price !== null) {
      return formatPriceIdr(supplement.price);
    }
    return null;
  })();

  const cardImage =
    supplement.image_url || variants.find((v) => v.image_url)?.image_url || DEFAULT_IMAGE;

  return (
    <article className="comic-card flex flex-col overflow-hidden rounded-2xl bg-white">
      <Link
        to={`/supplements/${supplement.slug}`}
        className="relative aspect-square w-full overflow-hidden border-b-2 border-[#111111] bg-[#FAF6EC] halftone-bg"
      >
        <img
          src={cardImage}
          alt={supplement.name}
          loading="lazy"
          onError={(e) => {
            const img = e.currentTarget;
            if (!img.src.endsWith(DEFAULT_IMAGE)) {
              img.src = DEFAULT_IMAGE;
            }
          }}
          className="h-full w-full object-contain p-4 transition-transform duration-300 hover:scale-105"
        />
        <span className="absolute top-3 left-3 rounded-md border-2 border-[#111111] bg-[#FACC15] px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wide text-[#111111] shadow-[2px_2px_0px_#111111]">
          {supplement.category_name}
        </span>
        {variants.length > 0 && (
          <span className="absolute bottom-3 right-3 rounded-md border-2 border-[#111111] bg-white px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-[#111111] shadow-[2px_2px_0px_#111111]">
            {formatVariantBadge(variants.length, supplement.variant_label)}
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <p className="text-[11px] font-black uppercase tracking-widest text-[#D92323]">
          {supplement.brand}
        </p>
        <Link to={`/supplements/${supplement.slug}`} className="mt-1">
          <h3 className="font-display line-clamp-2 text-base font-bold leading-snug text-[#111111] hover:text-[#D92323] transition-colors">
            {supplement.name}
          </h3>
        </Link>

        {priceDisplay && (
          <p className="mt-1.5 font-display text-base font-black text-[#1B7A43]">
            {priceDisplay}
          </p>
        )}

        {/* Store Availability Pills */}
        <div className="mt-3 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-wide text-neutral-500 mb-1.5 flex items-center gap-1">
            <MapPin className="h-3 w-3 text-[#1B7A43]" />
            {availableStores.length > 0 ? 'Available at:' : 'Store status:'}
          </p>
          {availableStores.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {availableStores.map((st) => (
                <span
                  key={st.store_id}
                  className="inline-flex items-center rounded-md border border-[#111111] bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-bold text-[#14532D]"
                >
                  {st.store_name.replace(/^Smokey's\s+/i, '')}
                </span>
              ))}
            </div>
          ) : (
            <span className="inline-flex items-center rounded-md border border-neutral-300 bg-neutral-100 px-2 py-0.5 text-[11px] font-semibold text-neutral-500">
              Currently unavailable
            </span>
          )}
        </div>

        <Link
          to={`/supplements/${supplement.slug}`}
          className="comic-btn mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#111111] px-4 py-2.5 text-xs font-black uppercase tracking-wider text-[#FACC15] hover:bg-[#D92323] hover:text-white"
        >
          View Details
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </article>
  );
}
