// From the repo root:
// npx tsx scripts/cleanup-blog.ts [--dry-run]
// npx tsx scripts/cleanup-blog.ts --apply tmp/blog-cleanup/<dry-run>
// npx tsx scripts/cleanup-blog.ts --rollback tmp/blog-cleanup/<applied-run> [--apply]
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { config } from "dotenv";
import type { BlogPost, Prisma } from "../src/generated/prisma/client";
import { historical, planPost, retired, targets } from "./lib/blog-cleanup";

config({ path: [".env", ".env.local"], quiet: true });

const root = resolve("tmp", "blog-cleanup");
const fields = ["category", "content", "status"] as const;
type Change = ReturnType<typeof planPost>;

function save(directory: string, name: string, value: unknown) {
  writeFileSync(join(directory, name + ".json"), JSON.stringify(value, null, 2), { flag: "wx" });
}

function read(directory: string, name: string): BlogPost[] {
  return JSON.parse(readFileSync(join(directory, name + ".json"), "utf8"), (key, value) =>
    value && ["publishedAt", "createdAt", "updatedAt"].includes(key) ? new Date(value) : value);
}

function snapshot(rows: BlogPost[], expected: BlogPost[], checkUpdatedAt = true) {
  for (const post of expected) {
    const actual = rows.find(row => row.id === post.id);
    assert(actual && isDeepStrictEqual(actual, checkUpdatedAt ? post : { ...post, updatedAt: actual.updatedAt }),
      "Unexpected data or concurrent edit: " + post.slug);
  }
}

async function scan(db: Pick<Prisma.TransactionClient, "blogPost">) {
  const rows = await db.blogPost.findMany({
    where: { OR: [{ status: "PUBLISHED" }, { slug: { in: [...targets, historical] } }] },
    orderBy: { slug: "asc" },
  });
  assert(!rows.some(p => p.slug === historical), "Historical slug now exists; review its redirect");
  for (const slug of targets) {
    const p = rows.find(row => row.slug === slug);
    assert(p && (retired.includes(slug) || (p.status === "PUBLISHED" && p.publishedAt && p.publishedAt <= new Date())),
      "Missing or unpublished target: " + slug);
  }
  return rows;
}

function plan(rows: BlogPost[]) {
  return rows.map(planPost).filter(c => targets.includes(c.before.slug) || c.edits.length);
}

function rollbackPlan(directory: string, rows: BlogPost[]): Change[] {
  const originals = read(directory, "before");
  const receipt = read(directory, "readback");
  const forward = plan(originals);
  assert(targets.every(slug => originals.some(p => p.slug === slug)) && forward.length === originals.length);
  snapshot(receipt, forward.map(c => c.after), false);
  snapshot(rows, receipt);
  return forward.map(({ before: original }) => {
    const before = receipt.find(p => p.id === original.id)!;
    const edits = fields.filter(key => before[key] !== original[key]).map(key => "Restore " + key);
    return { before, after: original, edits };
  });
}

async function main() {
  const args = process.argv.slice(2);
  const rollback = args[0] === "--rollback";
  const apply = rollback ? args[2] === "--apply" : args[0] === "--apply";
  assert(rollback ? args.length === (apply ? 3 : 2) : apply ? args.length === 2 :
    !args.length || (args.length === 1 && args[0] === "--dry-run"), "Invalid arguments; see usage in scripts/cleanup-blog.ts");
  const directory = args[1] ? resolve(args[1]) : join(root, new Date().toISOString().replace(/[:.]/g, "-"));
  assert(dirname(directory) === root, "Use a run directory under tmp/blog-cleanup");
  const { prisma } = await import("../src/lib/prisma");
  try {
    const rows = await scan(prisma);
    const changes = rollback ? rollbackPlan(directory, rows) : plan(rows);
    const before = changes.map(c => c.before);
    const proposed = changes.map(c => c.after);
    const changed = changes.filter(c => c.edits.length);
    if (!rollback && !apply) {
      mkdirSync(directory, { recursive: true });
      save(directory, "before", before);
      save(directory, "proposed", proposed);
    }
    console.log(JSON.stringify({
      mode: apply ? "apply" : "dry-run", rollback, directory,
      publishedScanned: rows.filter(p => p.status === "PUBLISHED").length, historicalExists: false,
      changes: changed.map(c => ({ slug: c.before.slug, fields: fields.filter(k => c.before[k] !== c.after[k]), edits: c.edits })),
    }, null, 2));
    if (!apply || !changed.length) return;

    if (!rollback) {
      // Reject drift between the reviewed dry-run and this execution, even if
      // the same patch would still be applicable to a newer article.
      assert(isDeepStrictEqual(read(directory, "before"), before) &&
        isDeepStrictEqual(read(directory, "proposed"), proposed), "Plan changed; repeat dry-run and review");
    }
    const output = rollback ? "rollback" : "readback";
    assert(!existsSync(join(directory, output + ".json")), "Receipt already exists");
    const receipt = await prisma.$transaction(async tx => {
      const current = await scan(tx);
      snapshot(current, before);
      if (!rollback) assert(isDeepStrictEqual(plan(current), changes), "Published links changed");
      for (const { before: p, after } of changed) {
        const result = await tx.blogPost.updateMany({
          where: { id: p.id, slug: p.slug, updatedAt: p.updatedAt, status: p.status, publishedAt: p.publishedAt, content: p.content },
          data: {
            ...(p.category !== after.category && { category: after.category }),
            ...(p.content !== after.content && { content: after.content }),
            ...(p.status !== after.status && { status: after.status }),
          },
        });
        assert(result.count === 1, "Concurrent edit: " + p.slug);
      }
      const updated = await scan(tx);
      snapshot(updated, proposed, false);
      if (!rollback) assert(plan(updated).every(c => !c.edits.length), "Unresolved cleanup changes");
      return updated.filter(p => before.some(b => b.id === p.id));
    }, { isolationLevel: "Serializable", timeout: 60000 });

    save(directory, output, receipt);
    const readback = await scan(prisma);
    snapshot(readback, receipt);
    if (!rollback) assert(plan(readback).every(c => !c.edits.length), "Published link or content check failed");
    console.log("Verified " + changed.length + " updates, all original publishedAt values and unchanged fields.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(error => {
  console.error(String(error.message).replaceAll(process.env.DATABASE_URL || "__NO_DATABASE_URL__", "[redacted]")
    .replace(/postgres(?:ql)?:\/\/\S+/g, "[redacted]"));
  process.exitCode = 1;
});
