declare global {
  interface Window {
    dataLayer: Record<string, unknown>[];
  }
}

function push(event: string, params: Record<string, unknown> = {}) {
  if (typeof window === 'undefined') return;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event, ...params });
}

export function trackSelectItem(product: { sku?: string; name: string; price?: number }) {
  push('select_item', {
    item_id: product.sku ?? '',
    item_name: product.name,
    price: product.price ?? 0,
    currency: 'COP',
  });
}

export function trackViewItem(product: { sku?: string; name: string; price?: number }) {
  push('view_item', {
    item_id: product.sku ?? '',
    item_name: product.name,
    price: product.price ?? 0,
    currency: 'COP',
  });
}

export function trackWhatsAppClick(product: { sku?: string; name: string; price?: number }) {
  push('whatsapp_click', {
    item_id: product.sku ?? '',
    item_name: product.name,
    price: product.price ?? 0,
    value: product.price ?? 0,
    currency: 'COP',
  });
}
