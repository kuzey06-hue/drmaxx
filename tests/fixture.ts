import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";
const nativeRequire = createRequire(import.meta.url);
// Execute actual route modules with an isolated in-memory database and stubbed outbound services.
// No network, email, payment, production credentials or customer records are used.
export function fixture() {
  const db: Record<string, Record<string, any>[]> = {
    products: [{ id: "b6", name: "B6 100 ml", slug: "b6", price: 1190, stock: 20, active: true }],
    orders: [], coupons: [],
  };
  const payments: any[] = [];
  let failWrites = false;
  function from(table: string) {
    let filters: ((r: any) => boolean)[] = [];
    let mode = "select", payload: any, single = false;
    const query: any = {
      select: () => query, order: () => query,
      eq: (key: string, value: any) => { filters.push(r => r[key] === value); return query; },
      in: (key: string, values: any[]) => { filters.push(r => values.includes(r[key])); return query; },
      lte: (key: string, value: number) => { filters.push(r => r[key] <= value); return query; },
      insert: (row: any) => { mode = "insert"; payload = row; return query; },
      update: (row: any) => { mode = "update"; payload = row; return query; },
      delete: () => { mode = "delete"; return query; },
      single: () => { single = true; return query; },
      maybeSingle: () => { single = true; return query; },
      then: (accept: any, reject: any) => {
        if (failWrites && mode !== "select") return Promise.resolve({ data: null, error: new Error("simulated DB failure") }).then(accept, reject);
        let rows = (db[table] ?? []).filter(r => filters.every(f => f(r)));
        if (mode === "insert") { const row = structuredClone(payload); db[table].push(row); rows = [row]; }
        if (mode === "update") rows.forEach(r => Object.assign(r, payload));
        if (mode === "delete") db[table] = db[table].filter(r => !rows.includes(r));
        return Promise.resolve({ data: structuredClone(single ? rows[0] ?? null : rows), error: null }).then(accept, reject);
      },
    };
    return query;
  }
  const mocks: Record<string, any> = {
    "@/lib/supabase": { supabaseAdmin: { from } },
    "@/lib/adminNotifications": { createAdminNotification: async () => {} },
    "@/lib/orderEmails": { sendNewOrderEmail: async () => {} },
    "@/lib/paytr": { getPayTRToken: async (_config: any, data: any) => { payments.push(data); return { status: "success", token: "TEST_ONLY" }; } },
    "next-auth": { getServerSession: async () => null },
    "@/lib/authOptions": { authOptions: {} },
  };
  const cache = new Map<string, any>();
  function load(file: string): any {
    const filename = resolve(file);
    if (cache.has(filename)) return cache.get(filename);
    const output = ts.transpileModule(readFileSync(filename, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
    }).outputText;
    const loadedModule = { exports: {} }; cache.set(filename, loadedModule.exports);
    const require = (id: string) => {
      if (mocks[id]) return mocks[id];
      if (id.startsWith("@/")) return load(id.slice(2) + ".ts");
      if (id.startsWith(".")) return load(resolve(dirname(filename), id) + ".ts");
      return nativeRequire(id);
    };
    new Function("require", "module", "exports", output)(require, loadedModule, loadedModule.exports);
    return loadedModule.exports;
  }
  return { db, payments, load, failWrites: () => { failWrites = true; } };
}
