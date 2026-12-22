import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { MapPin, Menu, MessageCircle, ShieldCheck, X } from 'lucide-react';
import { usePublicConfig } from '../context/PublicConfigContext';

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const { config, getGeneralWhatsAppUrl } = usePublicConfig();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-bold uppercase tracking-wide transition-colors ${
      isActive
        ? 'text-[#D92323] underline decoration-2 underline-offset-4'
        : 'text-[#111111] hover:text-[#D92323]'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF6EC] text-[#111111]">
      {/* Vintage Marquee Strip */}
      <div className="bg-[#111111] text-[#FACC15] border-b-2 border-[#111111] py-1.5 px-4 text-center text-[11px] sm:text-xs font-bold uppercase tracking-widest">
        THE ORIGINAL SINCE 2021 • 5 BALI LOCATIONS • IN-STORE SUPPLEMENT AVAILABILITY
      </div>

      {/* Header */}
      <header className="sticky top-0 z-40 border-b-[3px] border-[#111111] bg-[#FAF6EC]">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-3 group">
            {/* Comic Sticker Brand Lockup */}
            <div className="-rotate-2 rounded-lg border-2 border-[#111111] bg-[#D92323] px-3 py-1 shadow-[3px_3px_0px_#111111] transition-transform group-hover:rotate-0">
              <span className="font-comic text-xl sm:text-2xl leading-none text-[#FACC15] tracking-wider drop-shadow-[1px_1px_0px_#111111]">
                SMOKEY&apos;S
              </span>
            </div>
            <div className="hidden sm:block leading-tight">
              <span className="font-display block text-xs font-black uppercase tracking-wider text-[#111111]">
                Protein Smoothies
              </span>
              <span className="block text-[11px] font-semibold text-[#1B7A43]">
                Supplement Catalog &amp; Store Finder
              </span>
            </div>
          </Link>

          {/* Desktop Navigation (no admin link) */}
          <nav className="hidden md:flex items-center gap-7">
            <NavLink to="/" end className={navLinkClass}>
              Home
            </NavLink>
            <NavLink to="/catalog" className={navLinkClass}>
              Supplements
            </NavLink>
            <a
              href="/#locations"
              className="text-sm font-bold uppercase tracking-wide text-[#111111] hover:text-[#D92323] transition-colors"
            >
              5 Stores
            </a>
            <NavLink to="/faq" className={navLinkClass}>
              FAQ
            </NavLink>
            <a
              href={getGeneralWhatsAppUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="comic-btn inline-flex items-center gap-2 rounded-xl bg-[#1B7A43] px-4 py-2 text-xs font-black uppercase tracking-wider text-white hover:bg-[#156235]"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp Us
            </a>
          </nav>

          {/* Mobile toggle */}
          <button
            type="button"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden rounded-lg border-2 border-[#111111] bg-white p-1.5 text-[#111111] shadow-[2px_2px_0px_#111111]"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Nav */}
        {mobileOpen && (
          <div className="md:hidden border-t-2 border-[#111111] bg-[#FAF6EC] px-4 py-4 space-y-3">
            <Link
              to="/"
              onClick={() => setMobileOpen(false)}
              className="block py-1.5 text-sm font-bold uppercase text-[#111111]"
            >
              Home
            </Link>
            <Link
              to="/catalog"
              onClick={() => setMobileOpen(false)}
              className="block py-1.5 text-sm font-bold uppercase text-[#111111]"
            >
              Supplements
            </Link>
            <a
              href="/#locations"
              onClick={() => setMobileOpen(false)}
              className="block py-1.5 text-sm font-bold uppercase text-[#111111]"
            >
              5 Store Locations
            </a>
            <Link
              to="/faq"
              onClick={() => setMobileOpen(false)}
              className="block py-1.5 text-sm font-bold uppercase text-[#111111]"
            >
              FAQ
            </Link>
            <a
              href={getGeneralWhatsAppUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="comic-btn inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1B7A43] px-4 py-2.5 text-sm font-black uppercase text-white"
            >
              <MessageCircle className="h-4 w-4" />
              Chat on WhatsApp
            </a>
          </div>
        )}
      </header>

      {/* Main content */}
      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="border-t-[3px] border-[#111111] bg-[#111111] text-[#FAF6EC]">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-3">
            <div>
              <div className="inline-block -rotate-1 rounded-lg border-2 border-[#FAF6EC] bg-[#D92323] px-3 py-1 mb-4">
                <span className="font-comic text-xl text-[#FACC15] tracking-wider">
                  SMOKEY&apos;S
                </span>
              </div>
              <p className="text-sm leading-relaxed text-neutral-300">
                Choosing human connection in our physical Bali stores. Browse our supplement
                catalog and check which of our 5 locations has what you need before you drop by.
              </p>
              <div className="mt-5">
                <a
                  href={getGeneralWhatsAppUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border-2 border-[#FACC15] bg-[#1B7A43] px-4 py-2.5 text-xs font-black uppercase tracking-wider text-white hover:bg-[#156235] transition-colors"
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp Customer Support
                </a>
              </div>
            </div>

            <div>
              <h3 className="font-comic text-lg tracking-wider text-[#FACC15] mb-3">
                QUICK LINKS
              </h3>
              <ul className="space-y-2 text-sm text-neutral-300">
                <li>
                  <Link to="/" className="hover:text-[#FACC15] transition-colors">
                    Home
                  </Link>
                </li>
                <li>
                  <Link to="/catalog" className="hover:text-[#FACC15] transition-colors">
                    Browse Supplement Catalog
                  </Link>
                </li>
                <li>
                  <a href="/#locations" className="hover:text-[#FACC15] transition-colors">
                    Five Bali Store Locations
                  </a>
                </li>
                <li>
                  <Link to="/faq" className="hover:text-[#FACC15] transition-colors">
                    Frequently Asked Questions
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-comic text-lg tracking-wider text-[#FACC15] mb-3 flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#D92323]" />
                HEALTH DISCLAIMER
              </h3>
              <p className="text-xs leading-relaxed text-neutral-400">
                This website is an informational supplement catalog designed to help visitors check
                in-store availability. Nothing here is medical advice, diagnosis, or treatment.
                Always consult a qualified healthcare professional if you need advice about
                supplement suitability, interactions, or medical conditions.
              </p>
              <div className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-[#FACC15]">
                <MapPin className="h-3.5 w-3.5 text-[#D92323]" />
                <span>Bali, Indonesia — 5 Physical Stores</span>
              </div>
            </div>
          </div>

          <div className="mt-10 border-t border-neutral-800 pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-neutral-400">
            <p>
              &copy; {new Date().getFullYear()} {config.storeBrandName}. All rights reserved.
            </p>
            <p>In-store availability is updated by our branch team.</p>
          </div>
        </div>
      </footer>

      {/* Floating Comic WhatsApp Button */}
      <a
        href={getGeneralWhatsAppUrl()}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with us on WhatsApp"
        className="comic-btn fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-[#FACC15] px-4 py-3 text-xs sm:text-sm font-black uppercase tracking-wide text-[#111111] hover:bg-[#fde047]"
      >
        <MessageCircle className="h-5 w-5 text-[#1B7A43]" />
        <span className="hidden sm:inline">Ask on WhatsApp</span>
      </a>
    </div>
  );
}
