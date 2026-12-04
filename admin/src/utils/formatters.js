export const AD_TYPES = [
  { value: 'banner', label: 'Banner Advertisement' },
  { value: 'fullscreen', label: 'Full-Screen Advertisement (Interstitial)' },
];

export const AD_PLACEMENTS = [
  { value: 'bottom_sticky', label: 'Bottom Sticky Banner (Default)' },
  { value: 'top_banner', label: 'Top Banner' },
  { value: 'in_content', label: 'In-Content Banner' },
  { value: 'sidebar_banner', label: 'Sidebar Banner' },
  { value: 'fullscreen_interstitial', label: 'Full-Screen Interstitial Overlay' },
  { value: 'home_top', label: 'Home Top Banner' },
  { value: 'home_mid', label: 'Home Mid Showcase' },
  { value: 'features_banner', label: 'Features Page Banner' },
  { value: 'pricing_banner', label: 'Pricing Page Banner' },
  { value: 'public_footer', label: 'Public Footer Strip' },
];

export const BANNER_PLACEMENTS = AD_PLACEMENTS.filter(
  (p) => p.value !== 'fullscreen_interstitial'
);

export const getPlacementLabel = (value) =>
  AD_PLACEMENTS.find((p) => p.value === value)?.label || value;

export const formatNumber = (num) =>
  new Intl.NumberFormat('en-IN').format(Number(num || 0));

export const formatPercent = (num) => `${Number(num || 0).toFixed(2)}%`;

export const formatDate = (dateInput) => {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
};

export const formatDateTime = (dateInput) => {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  });
};

export const toIstDateInput = (dateInput) => {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  const shifted = new Date(d.getTime() + 330 * 60 * 1000);
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, '0')}-${String(shifted.getUTCDate()).padStart(2, '0')}`;
};
