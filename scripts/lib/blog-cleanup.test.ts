import assert from "node:assert/strict";
import test from "node:test";
import type { BlogPost } from "../../src/generated/prisma/client";
import { fixLinks, oem, planPost, retired, skincare } from "./blog-cleanup";

function fixture(blocks: unknown[], slug = "other-article"): BlogPost {
  return {
    id: "example", title: "Original", slug, status: "PUBLISHED",
    category: "Cosmetic Glass Packaging", excerpt: "Original excerpt", readTimeMinutes: 4,
    coverImage: null, coverImageAlt: null, featured: false,
    createdAt: new Date(1), updatedAt: new Date(3), publishedAt: new Date(2),
    content: JSON.stringify({ version: "2.31.1", time: 1234, blocks }),
  };
}

test("archive changes status alone and is idempotent", () => {
  for (const slug of retired) {
    const original = fixture([{ type: "paragraph", data: { text: "Preserve me." } }], slug);
    const { after } = planPost(original);
    assert.deepEqual(after, { ...original, status: "ARCHIVED" });
    assert.deepEqual(planPost(after).edits, []);
    assert.throws(() => planPost({ ...original, status: "DRAFT" }));
  }
});

test("repairs nested links, preserving query, fragment, attributes and other destinations", () => {
  const original = fixture([{
    type: "list", data: { style: "unordered", items: [
      '<a href="/blog/' + retired[0] + '">Read</a>',
      { content: "<a target='_blank' href='https://www.glarivoglass.com/blog/" + retired[1] + "/?from=ref#step'>OEM</a>",
        items: ['<a href="mailto:sales@glarivoglass.com">Email</a>'] },
    ] },
  }]);
  const { after, edits } = planPost(original);
  assert.equal(edits.length, 2);
  assert.equal(after.content, original.content.replace(retired[0], skincare).replace(retired[1] + "/", oem));
  assert.deepEqual(planPost(after).edits, []);
  const external = '<a href="https://other.example/blog/' + retired[0] + '">Other</a>';
  assert.equal(fixLinks(external, "other-article", []), external);
});

test("brand cleanup preserves attributes, domains, email and block metadata", () => {
  const original = fixture([{
    id: "a", type: "paragraph", data: {
      text: 'At glarivoglass, <a href="/products?from=glarivoglass">browse</a> or email sales@glarivoglass.com.',
    },
  }], skincare);
  const { after } = planPost(original);
  assert.equal(after.content, original.content.replace("At glarivoglass", "At Glarivo"));
  assert.deepEqual(planPost(after).edits, []);
});

test("unrecognized content or a changed OEM selection stops planning", () => {
  assert.throws(() => planPost({ ...fixture([]), content: "plain text" }), /Invalid Editor.js/);
  assert.throws(() => planPost(fixture([{ type: "paragraph", data: { text: "New edition" } }], oem)),
    /Unexpected OEM selection/);
});
