// One known-good image used when a stored photo or video poster is missing.
export const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1478147427282-58a87a120781?auto=format&fit=crop&w=1800&q=80';

export const fallbackOnError = (event) => {
  const img = event.currentTarget;
  img.onerror = null;
  img.src = FALLBACK_IMAGE;
};
