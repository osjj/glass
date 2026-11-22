const canonicalProductSlugs = {
  "s20172-foundation-bottle-9": "s20172-foundation-bottle-58",
  "s20172-foundation-bottle-57": "s20172-foundation-bottle-58",
  "a2929-essential-oil-bottle-97": "a2929-essential-oil-bottle-98",
  "a2929-essential-oil-bottle-100": "a2929-essential-oil-bottle-98",
  "s20001-s20007-essential-oil-bottle-105": "s20001-s20007-essential-oil-bottle-19",
  "s20494-essential-oil-bottle-95": "s20494-essential-oil-bottle-96",
};

export const retiredProductSlugs = Object.keys(canonicalProductSlugs);

export const productRedirects = Object.entries(canonicalProductSlugs).map(
  ([retiredSlug, canonicalSlug]) => ({
    source: `/products/${retiredSlug}`,
    destination: `/products/${canonicalSlug}`,
    permanent: true,
  }),
);
