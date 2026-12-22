import { useState } from 'react';
import { ChevronDown, MessageCircle } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { usePublicConfig } from '../context/PublicConfigContext';

const FAQ_ITEMS = [
  {
    q: 'How can I check product availability?',
    a: 'Visit our Supplement Catalog page and use the search bar or store location filter. Each product card and product detail page shows which of our five Bali stores currently carry that item.',
  },
  {
    q: 'Does every store carry the same products?',
    a: 'Not always. Each of our five physical locations (Nelayan, Tumbak Bayuh, Babakan Protein, Umalas, and Kedungu Protein) maintains its own availability based on local customer demand and restocking.',
  },
  {
    q: 'How can I ask about a specific supplement?',
    a: 'Open any product detail page and click the "Ask About This Supplement" button. It opens WhatsApp with the product name and brand pre-filled so our staff can assist you right away.',
  },
  {
    q: 'How can I find your store locations?',
    a: 'All five Smokey’s Protein Smoothies locations are listed on our homepage under the Locations section with full addresses and direct Google Maps links.',
  },
  {
    q: 'How can I contact customer support?',
    a: 'You can reach our team directly via WhatsApp using the floating WhatsApp button at the bottom right of any page or the button below.',
  },
  {
    q: 'Can I request information about a product?',
    a: 'Yes! Simply send us a message on WhatsApp from the product page or our general support link, and our store team will share any available product details.',
  },
  {
    q: 'Is the website showing real-time stock quantities?',
    a: 'This catalog displays store availability status (Available or Unavailable) rather than exact unit counts. Availability is updated by our store administrators. If you are traveling from afar, feel free to message us on WhatsApp to double-check before visiting.',
  },
];

export function FaqPage() {
  const { getGeneralWhatsAppUrl } = usePublicConfig();
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <PublicLayout>
      <div className="halftone-red border-b-[3px] border-[#111111]">
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 text-center">
          <h1 className="font-comic text-4xl sm:text-5xl uppercase tracking-wide text-[#FAF6EC] comic-text-stroke">
            Frequently Asked Questions
          </h1>
          <p className="mt-3 text-sm sm:text-base font-semibold text-[#FAF6EC]">
            Everything you need to know about checking supplement availability across our five Bali
            locations.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="space-y-3">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={idx}
                className="rounded-xl border-2 border-[#111111] bg-white shadow-[3px_3px_0px_#111111] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between px-6 py-4 text-left text-sm sm:text-base font-bold text-[#111111] hover:bg-[#FAF6EC] cursor-pointer"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-5 w-5 text-[#D92323] shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm leading-relaxed text-neutral-700 border-t border-neutral-200 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="comic-panel mt-10 rounded-2xl bg-[#FACC15] p-8 text-center">
          <h2 className="font-comic text-2xl sm:text-3xl uppercase text-[#111111]">
            Still Have a Question?
          </h2>
          <p className="mt-2 text-sm font-semibold text-[#111111]">
            Send us a message on WhatsApp and our team will be glad to help.
          </p>
          <a
            href={getGeneralWhatsAppUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="comic-btn mt-5 inline-flex items-center gap-2 rounded-xl bg-[#1B7A43] px-6 py-3 text-sm font-black uppercase tracking-wider text-white hover:bg-[#156235]"
          >
            <MessageCircle className="h-4 w-4" />
            Message Us on WhatsApp
          </a>
        </div>
      </div>
    </PublicLayout>
  );
}
