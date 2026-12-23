import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Loader2, MapPin, Search } from 'lucide-react';
import type { Supplement } from '../../shared/types';
import { formatPriceIdr } from '../../shared/validation';
import { usePublicConfig } from '../context/PublicConfigContext';
import { publicApi } from '../lib/api';

const DEFAULT_IMAGE = '/images/default-supplement.svg';

interface SearchAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  onSubmitSearch: (query: string) => void;
  placeholder?: string;
  variant?: 'hero' | 'catalog';
  className?: string;
}

export function SearchAutocomplete({
  value,
  onChange,
  onSubmitSearch,
  placeholder = 'Search supplements or brands...',
  variant = 'catalog',
  className = '',
}: SearchAutocompleteProps) {
  const navigate = useNavigate();
  const { config } = usePublicConfig();
  const containerRef = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<Supplement[]>([]);
  const [totalMatches, setTotalMatches] = useState(0);
  const [activeIndex, setActiveIndex] = useState(-1);

  const trimmed = value.trim();

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced fetch of matching supplements
  useEffect(() => {
    if (trimmed.length < 1) {
      setSuggestions([]);
      setTotalMatches(0);
      setLoading(false);
      setActiveIndex(-1);
      return;
    }

    let cancelled = false;
    setLoading(true);

    const timer = setTimeout(() => {
      publicApi
        .getSupplements({ q: trimmed, limit: 6, sort: 'name_asc' })
        .then((res) => {
          if (cancelled) return;
          setSuggestions(res.items);
          setTotalMatches(res.pagination.total);
          setActiveIndex(-1);
        })
        .catch(() => {
          if (cancelled) return;
          setSuggestions([]);
          setTotalMatches(0);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [trimmed]);

  const handleSelectProduct = (slug: string) => {
    setOpen(false);
    setActiveIndex(-1);
    navigate(`/supplements/${slug}`);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      if (trimmed.length >= 1) setOpen(true);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (suggestions.length === 0) return;
      setActiveIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (suggestions.length === 0) return;
      setActiveIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1));
    } else if (e.key === 'Enter') {
      if (open && activeIndex >= 0 && suggestions[activeIndex]) {
        e.preventDefault();
        handleSelectProduct(suggestions[activeIndex].slug);
      } else {
        setOpen(false);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  const showDropdown = open && trimmed.length >= 1;

  const inputClassName =
    variant === 'hero'
      ? 'w-full rounded-xl bg-transparent py-3 pl-11 pr-10 text-sm sm:text-base font-medium text-[#111111] placeholder:text-neutral-500 focus:outline-none'
      : 'w-full rounded-xl border-2 border-[#111111] bg-[#FAF6EC] py-2.5 pl-10 pr-10 text-sm font-medium text-[#111111] placeholder:text-neutral-500 focus:bg-white focus:outline-none';

  const iconClassName =
    variant === 'hero'
      ? 'absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-[#111111] pointer-events-none'
      : 'absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#111111] pointer-events-none';

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <Search className={iconClassName} />
      <input
        type="search"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => {
          if (trimmed.length >= 1) setOpen(true);
        }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-expanded={showDropdown}
        aria-autocomplete="list"
        className={inputClassName}
      />

      {loading && trimmed.length >= 1 && (
        <Loader2 className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-neutral-500 pointer-events-none" />
      )}

      {showDropdown && (
        <div
          role="listbox"
          className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border-2 border-[#111111] bg-white text-left shadow-[4px_4px_0px_#111111]"
        >
          {loading && suggestions.length === 0 ? (
            <div className="flex items-center justify-center gap-2 px-4 py-5 text-sm font-semibold text-neutral-500">
              <Loader2 className="h-4 w-4 animate-spin text-[#D92323]" />
              Searching supplements...
            </div>
          ) : suggestions.length === 0 ? (
            <div className="px-4 py-5 text-center">
              <p className="text-sm font-bold text-[#111111]">
                No matches for &ldquo;{trimmed}&rdquo;
              </p>
              <p className="mt-0.5 text-xs text-neutral-500">
                Try another product name or brand.
              </p>
            </div>
          ) : (
            <>
              <ul className="max-h-80 divide-y divide-neutral-100 overflow-y-auto">
                {suggestions.map((item, idx) => {
                  const isActive = idx === activeIndex;
                  const variants = item.variants || [];
                  const thumb =
                    item.image_url ||
                    variants.find((v) => v.image_url)?.image_url ||
                    DEFAULT_IMAGE;
                  const availCount = item.availability.filter((a) => a.is_available).length;

                  const priceText = (() => {
                    if (!config.showPrices || !item.show_price) return null;
                    if (variants.length > 0) {
                      const prices = variants
                        .map((v) => v.price ?? item.price)
                        .filter((p): p is number => p !== null && p !== undefined);
                      if (prices.length === 0) return null;
                      const minP = Math.min(...prices);
                      const maxP = Math.max(...prices);
                      return minP !== maxP ? `From ${formatPriceIdr(minP)}` : formatPriceIdr(minP);
                    }
                    return item.price !== null ? formatPriceIdr(item.price) : null;
                  })();

                  return (
                    <li key={item.id} role="option" aria-selected={isActive}>
                      <button
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => handleSelectProduct(item.slug)}
                        className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors cursor-pointer ${
                          isActive ? 'bg-[#FAF6EC]' : 'hover:bg-[#FAF6EC]'
                        }`}
                      >
                        <img
                          src={thumb}
                          alt={item.name}
                          onError={(e) => {
                            const img = e.currentTarget;
                            if (!img.src.endsWith(DEFAULT_IMAGE)) {
                              img.src = DEFAULT_IMAGE;
                            }
                          }}
                          className="h-11 w-11 shrink-0 rounded-lg border border-neutral-200 bg-[#FAF6EC] object-contain p-0.5"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-[#111111]">{item.name}</p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold text-neutral-500">
                            <span className="text-[#D92323] uppercase tracking-wide">
                              {item.brand}
                            </span>
                            <span>•</span>
                            <span>{item.category_name}</span>
                            {variants.length > 0 && (
                              <>
                                <span>•</span>
                                <span className="text-[#111111]">
                                  {variants.length} {item.variant_label || 'Flavor'}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          {priceText && (
                            <p className="text-xs font-black text-[#1B7A43]">{priceText}</p>
                          )}
                          <p
                            className={`mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold ${
                              availCount > 0 ? 'text-[#14532D]' : 'text-neutral-400'
                            }`}
                          >
                            <MapPin className="h-3 w-3" />
                            {availCount > 0 ? `${availCount} store${availCount > 1 ? 's' : ''}` : 'Unavailable'}
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onSubmitSearch(trimmed);
                }}
                className="flex w-full items-center justify-between border-t-2 border-[#111111] bg-[#FACC15] px-4 py-2.5 text-xs font-black uppercase tracking-wider text-[#111111] hover:bg-[#fde047] cursor-pointer"
              >
                <span>
                  See all {totalMatches} result{totalMatches === 1 ? '' : 's'} for &ldquo;{trimmed}&rdquo;
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
