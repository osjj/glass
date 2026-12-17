import type { PublicCategory, PublicProduct } from "@/lib/public-products";

type StructuredCategory = Pick<PublicCategory, "id" | "slug" | "label" | "parentId">;

export function getProductCategoryTrail(
  product: Pick<PublicProduct, "category" | "categoryLabel">,
  categories: StructuredCategory[],
) {
  const byId = new Map(categories.map((category) => [category.id, category]));
  const trail: StructuredCategory[] = [];
  const visited = new Set<string>();
  let current = categories.find((category) => category.slug === product.category);

  while (current && !visited.has(current.id)) {
    trail.unshift(current);
    visited.add(current.id);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }

  return trail.length
    ? trail
    : [{ id: product.category, slug: product.category, label: product.categoryLabel, parentId: null }];
}

export function buildProductBreadcrumbStructuredData(
  product: Pick<PublicProduct, "slug" | "name">,
  categoryTrail: StructuredCategory[],
  siteUrl: string,
) {
  const canonicalUrl = new URL(`/products/${product.slug}`, `${siteUrl}/`).href;
  const breadcrumbEntries = [
    { name: "Home", item: `${siteUrl}/` },
    { name: "Products", item: `${siteUrl}/products` },
    ...categoryTrail.map((category) => ({
      name: category.label,
      item: `${siteUrl}/products/category/${category.slug}`,
    })),
    { name: product.name, item: canonicalUrl },
  ];

  // Inquiry-only product pages publish no offers, reviews, or ratings for product snippets.
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": `${canonicalUrl}#breadcrumb`,
    itemListElement: breadcrumbEntries.map((entry, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: entry.name,
      item: entry.item,
    })),
  };
}

