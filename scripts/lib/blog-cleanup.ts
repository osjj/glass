import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import type { BlogPost } from "../../src/generated/prisma/client";
import { getGuideCluster } from "../../src/data/guide-clusters";
import { ARTICLE_BLOCK_TYPES, parseArticleEditorJson, type ArticleEditorBlock } from "../../src/lib/article-content";

export const foundation = "foundation-serum-glass-pump-bottles-neck-finishes-dosage-output-formula-fit-guide";
export const skincare = "why-glass-is-the-default-for-premium-skincare";
export const rack = "restaurant-glassware-dishwasher-rack-fit-storage-checklist";
export const oem = "oem-glassware-design-from-brief-to-shelf";
export const historical = "how-to-find-the-right-glass-factory-in-china";
export const retired = ["why-cosmetic-brands-need-custom-glass-bottles", "how-glassware-is-made-from-sand-to-container"];
export const targets = [foundation, skincare, rack, oem, ...retired];
const category = "Cosmetic Glass Packaging";
const oldCategory = "Cosmetic & Fragrance Glass Packaging";
const imageNote = "Image note: the cover and illustrations in this article are AI-generated planning aids, not photographs of specific Glarivo products or evidence of completed fit or wash tests.";
const oemNote = "The illustrations and diagrams in this guide show examples of the design process. Use approved drawings and sealed samples for production and inspection.";
const glued = /^(\d+)(?=[A-Za-z])/;
const brand = /\bglarivoglass\b(?!\.com)/g;
const keepImages = [
  "diagram-01.webp", "diagram-02.webp", "c2_dfm.webp", "diagram-03.webp",
  "diagram-04.webp", "diagram-05.webp", "diagram-06.webp", "c5_mouldcavity.webp",
  "diagram-07.webp", "c6_sealed.webp", "c7_checklist.webp", "diagram-08.webp",
];
const imageRoot = "https://media.glarivoglass.com/site/blog/oem-glassware-design/";

function imageName(block: ArticleEditorBlock) {
  const { url } = block.data.file as { url: string };
  assert(url.startsWith(imageRoot), "Unexpected OEM image location");
  return url.slice(imageRoot.length);
}

function paragraph(blocks: ArticleEditorBlock[], id: string) {
  const block = blocks.find(b => b.id === id);
  assert(block?.type === "paragraph" && typeof block.data.text === "string", "Missing paragraph " + id);
  return block.data as { text: string };
}

function cleanBeauty(slug: string, blocks: ArticleEditorBlock[], edits: string[]) {
  const first = blocks[0];
  if (first.id === (slug === foundation ? "fp000" : "wg000")) {
    const meta = String(first.data.text);
    assert(first.type === "paragraph" && meta.startsWith("<b>Category:</b> Cosmetic &amp; Fragrance Glass Packaging<br />") &&
      meta.includes("Li Yuexiu") && meta.includes("<b>Published:</b>") && /\d+ min read$/.test(meta), "Unexpected byline");
    blocks.shift();
    edits.push("Remove pasted metadata " + first.id);
    // Preserve the About destination of the old byline on an existing brand mention.
    if (slug === foundation) {
      assert(meta.includes('href="/about"'));
      const rfq = paragraph(blocks, "fp079");
      assert(rfq.text.includes(" Glarivo’s "));
      rfq.text = rfq.text.replace(" Glarivo’s ", ' <a href="/about">Glarivo</a>’s ');
      edits.push("Move /about to fp079");
    }
  }
  for (const block of blocks) {
    if (typeof block.data.text !== "string") continue;
    block.data.text = block.data.text.replace(/<[^>]+>|[^<]+/g, part => {
      if (part.startsWith("<")) return part;
      return part.replace(brand, () => {
        edits.push("glarivoglass → Glarivo in " + block.id);
        return "Glarivo";
      });
    });
  }
  assert(!/^Category:/i.test(String(blocks[0].data.text).replace(/<[^>]+>/g, "").trim()));
  const body = JSON.stringify(blocks);
  assert(!/[\u4e00-\u9fff]/.test(body), "Chinese characters remain in " + slug);
  assert(!/\bglarivoglass\b(?!\.com)/.test(body.replace(/<[^>]+>/g, "")), "Brand text remains in " + slug);
}

function cleanRack(blocks: ArticleEditorBlock[], edits: string[]) {
  const notes = blocks.filter(b => b.type === "paragraph" && b.data.text === imageNote);
  assert.equal(notes.length, 1, "Expected exactly one rack image note");
  if (blocks[0] === notes[0]) {
    blocks.push(blocks.shift()!);
    edits.push("Move original image note after FAQ");
  }
  assert(blocks.at(-1) === notes[0] && !String(blocks[0].data.text).startsWith("Image note:"));
}

function cleanOem(blocks: ArticleEditorBlock[], edits: string[]) {
  const images = blocks.filter(b => b.type === "image");
  const names = images.map(imageName);
  assert.deepEqual(names.filter(name => keepImages.includes(name)), keepImages, "Unexpected OEM selection");
  if (images.length !== keepImages.length) {
    // Only prune the reviewed set of 56 complete blocks, including captions.
    const digest = createHash("sha256").update(JSON.stringify(images)).digest("hex");
    assert.equal(digest, "38f6bbd5634976f197aeacb410e7445f6445ab991e6fe07c167e462cd5807705",
      "Re-review changed OEM image set");
    for (const image of images) {
      const name = imageName(image);
      if (keepImages.includes(name)) continue;
      assert.doesNotMatch(String(image.data.caption), /<a\b/i);
      blocks.splice(blocks.indexOf(image), 1);
    }
    edits.push("Images 56 → 12. Keep " + keepImages.join(", "));
  }
  for (const block of blocks) {
    if (block.type === "header") {
      const text = String(block.data.text);
      const fixed = text.replace(glued, "$1 ");
      if (fixed !== text) edits.push("Space heading " + fixed);
      block.data.text = fixed;
    }
    if (block.type === "image" && imageName(block).startsWith("diagram-")) {
      const number = Number(imageName(block).slice(8, 10));
      const caption = String(block.data.caption);
      const fixed = caption.replace(/^<b>Figure \d+<\/b>/, "<b>Figure " + number + "</b>");
      if (fixed !== caption) edits.push(imageName(block) + " → Figure " + number);
      block.data.caption = fixed;
    }
  }
  const use = paragraph(blocks, "XDIs0NtrcL");
  if (!use.text.includes('href="/products"')) {
    use.text += ' Compare shapes in the <a href="/products">glassware catalogue</a> and note which features matter for that use.';
    edits.push("Add /products in XDIs0NtrcL");
  }
  const closing = paragraph(blocks, "sAcbaR5XPe");
  if (!closing.text.includes('href="/about#contact-heading"')) {
    closing.text += ' When you <a href="/about#contact-heading">request a quote from Glarivo</a>, include your draft specifications and a reference drawing.';
    edits.push("Add /about#contact-heading in sAcbaR5XPe");
  }
  if (!blocks.some(b => b.data.text === oemNote)) {
    blocks.push({ id: "oemImgNote", type: "paragraph", data: { text: oemNote } });
    edits.push("Append illustration note");
  }
  assert(blocks.at(-1)?.data.text === oemNote);
  assert(!blocks.some(b => b.type === "header" && glued.test(String(b.data.text))));
}

const replacements = new Map([["/blog/" + retired[0], "/blog/" + skincare], ["/blog/" + retired[1], "/blog/" + oem]]);
const firstSection = "1-three-propositions-one-decision-gate";

// Inspect HTML in all Editor.js text fields (including nested list items) without
// parsing and reserializing the HTML or modifying media URLs.
export function fixLinks(html: string, slug: string, edits: string[]) {
  if (slug === skincare) {
    const original = '<a href="/blog/' + retired[0] + '">Why Cosmetic Brands Need Custom Glass Bottles</a>';
    if (html.includes(original)) {
      const to = "/blog/" + skincare + "#" + firstSection;
      html = html.replace(original, '<a href="' + to + '">the decision criteria in section 1</a>');
      edits.push("Replace old bottle link with " + to);
    }
  }
  return html.replace(/(<a\b[^>]*?\shref\s*=\s*)(["'])(.*?)\2/gi, (all, prefix, quote, href: string) => {
    const match = href.match(/^((?:https?:)?\/\/(?:www\.)?glarivoglass\.com)?(\/blog\/[^/?#]+)\/?([?#].*)?$/i);
    if (!match) return all;
    const target = replacements.get(match[2].toLowerCase());
    if (!target) return all;
    const to = (match[1] ?? "") + target + (match[3] ?? "");
    edits.push(href + " → " + to);
    return prefix + quote + to + quote;
  });
}

export function planPost(post: BlogPost) {
  const { slug } = post;
  const edits: string[] = [];
  const after = { ...post };
  if (retired.includes(slug)) {
    assert(post.status === "PUBLISHED" || post.status === "ARCHIVED", "Unexpected status for " + slug);
    if (post.status !== "ARCHIVED") edits.push("PUBLISHED → ARCHIVED");
    after.status = "ARCHIVED";
    return { before: post, after, edits };
  }
  assert.equal(post.status, "PUBLISHED");
  const doc = parseArticleEditorJson(post.content);
  assert(doc?.blocks.length && doc.blocks.every(b => ARTICLE_BLOCK_TYPES.has(b.type)), "Invalid Editor.js: " + slug);
  const { blocks } = doc;
  if (slug === foundation || slug === skincare) {
    assert.equal(getGuideCluster("cosmetic-glass-packaging")?.title, category);
    assert([oldCategory, category].includes(post.category));
    if (post.category !== category) edits.push(post.category + " → " + category);
    after.category = category;
    cleanBeauty(slug, blocks, edits);
  }
  if (slug === rack) cleanRack(blocks, edits);
  if (slug === oem) cleanOem(blocks, edits);
  const content = JSON.stringify(doc, (_key, value) =>
    typeof value === "string" && /<a\b/i.test(value)
      ? fixLinks(value, slug, edits) : value);
  assert(!retired.some(s => content.toLowerCase().includes("/blog/" + s)), "Unresolved link in " + slug);
  if (edits.length && content !== JSON.stringify(JSON.parse(post.content))) {
    assert(parseArticleEditorJson(content), "Invalid output for " + slug);
    after.content = content;
  }
  return { before: post, after, edits };
}
