import assert from "node:assert/strict";
import test from "node:test";
import {
  buildProductBreadcrumbStructuredData,
  getProductCategoryTrail,
} from "./product-structured-data";

const product = {
  slug: "clear-shot-glass",
  name: "Clear Shot Glass",
  category: "shot-glass",
  categoryLabel: "Shot Glass",
};

const categories = [
  { id: "drinkware-id", slug: "drinkware", label: "Drinkware", parentId: null },
  { id: "shot-id", slug: "shot-glass", label: "Shot Glass", parentId: "drinkware-id" },
];

test("publishes only breadcrumbs for inquiry-only product pages", () => {
  const trail = getProductCategoryTrail(product, categories);
  assert.deepEqual(trail.map(({ slug }) => slug), ["drinkware", "shot-glass"]);

  const schema = buildProductBreadcrumbStructuredData(product, trail, "https://www.glarivoglass.com");
  assert.deepEqual(schema, {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": "https://www.glarivoglass.com/products/clear-shot-glass#breadcrumb",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://www.glarivoglass.com/" },
      { "@type": "ListItem", position: 2, name: "Products", item: "https://www.glarivoglass.com/products" },
      { "@type": "ListItem", position: 3, name: "Drinkware", item: "https://www.glarivoglass.com/products/category/drinkware" },
      { "@type": "ListItem", position: 4, name: "Shot Glass", item: "https://www.glarivoglass.com/products/category/shot-glass" },
      { "@type": "ListItem", position: 5, name: "Clear Shot Glass", item: "https://www.glarivoglass.com/products/clear-shot-glass" },
    ],
  });
});

test("uses the published product category when the category tree has no matching node", () => {
  const trail = getProductCategoryTrail(product, []);
  assert.deepEqual(trail.map(({ slug, label }) => ({ slug, label })), [
    { slug: "shot-glass", label: "Shot Glass" },
  ]);
});
