import React, { createContext, useContext, useEffect, useState } from 'react';
import type { PublicConfig } from '../../shared/types';
import { buildWhatsAppUrl } from '../../shared/validation';
import { publicApi } from '../lib/api';

const DEFAULT_CONFIG: PublicConfig = {
  whatsappNumber: import.meta.env.VITE_WHATSAPP_NUMBER || '6280000000000',
  storeBrandName: import.meta.env.VITE_STORE_NAME || "Smokey's Protein Smoothies",
  r2PublicUrl: import.meta.env.VITE_R2_PUBLIC_URL || '',
};

interface PublicConfigContextValue {
  config: PublicConfig;
  getGeneralWhatsAppUrl: () => string;
  getProductWhatsAppUrl: (productName: string, brand: string) => string;
}

const PublicConfigContext = createContext<PublicConfigContextValue | null>(null);

export function PublicConfigProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<PublicConfig>(DEFAULT_CONFIG);

  useEffect(() => {
    let mounted = true;
    publicApi
      .getConfig()
      .then((res) => {
        if (mounted && res.whatsappNumber) {
          setConfig(res);
        }
      })
      .catch(() => {
        // Keep env fallback if offline or API unavailable
      });
    return () => {
      mounted = false;
    };
  }, []);

  const getGeneralWhatsAppUrl = () =>
    buildWhatsAppUrl(
      config.whatsappNumber,
      'Hello, I have a general question about your supplement store. Could you please assist me?'
    );

  const getProductWhatsAppUrl = (productName: string, brand: string) =>
    buildWhatsAppUrl(
      config.whatsappNumber,
      `Hello, I would like to ask about this supplement.\n\nProduct Name: ${productName}\nBrand: ${brand}\n\nCould you please provide more information about this product?\n\nThank you.`
    );

  return (
    <PublicConfigContext.Provider
      value={{ config, getGeneralWhatsAppUrl, getProductWhatsAppUrl }}
    >
      {children}
    </PublicConfigContext.Provider>
  );
}

export function usePublicConfig(): PublicConfigContextValue {
  const ctx = useContext(PublicConfigContext);
  if (!ctx) {
    throw new Error('usePublicConfig must be used inside PublicConfigProvider');
  }
  return ctx;
}
