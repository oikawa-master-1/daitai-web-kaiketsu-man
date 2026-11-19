'use client';

import Script from 'next/script';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { analyticsPage, analyticsReferrer, canMeasure } from '@/lib/analytics';

type AnalyticsWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
};

export function SiteAnalytics() {
  const pathname = usePathname();
  const initialized = useRef(false);
  const previousPage = useRef<string | undefined>(undefined);
  const [enabled, setEnabled] = useState(false);
  const measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim();

  useEffect(() => {
    if (!canMeasure(measurementId, process.env.NEXT_PUBLIC_SITE_URL, window.location.origin, process.env.NODE_ENV === 'production')) return;
    const page = analyticsPage(pathname, window.location.origin);
    if (!page || previousPage.current === page.page_location) return;
    const target = window as AnalyticsWindow;
    target.dataLayer ??= [];
    target.gtag ??= function () { target.dataLayer!.push(arguments); };
    const referrer = previousPage.current ?? analyticsReferrer(document.referrer);
    if (!initialized.current) {
      // Apply before Google tag initialization, including destination-side auto config.
      target.gtag('set', 'send_page_view', false);
      target.gtag('set', { ...page, page_referrer: referrer });
      target.gtag('js', new Date());
      target.gtag('config', measurementId, {
        send_page_view: false,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
      });
      initialized.current = true;
      setEnabled(true);
    }
    target.gtag('set', { ...page, page_referrer: referrer });
    target.gtag('event', 'page_view', { ...page, page_referrer: referrer, send_to: measurementId });
    previousPage.current = page.page_location;
  }, [pathname, measurementId]);

  // Root layout persists across routes. Next Script deduplicates this ID.
  return enabled ? <Script id="site-ga4" src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`} strategy="afterInteractive" /> : null;
}
