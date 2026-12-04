import assert from "node:assert/strict";
import test from "node:test";
import { registerHooks } from "node:module";

// Simulate Next's argument-sensitive persistent cache, including warm entries.
const mock = (source) => "data:text/javascript," + encodeURIComponent(source);
const modules = {
  "server-only": mock("export {};"),
  "next/cache": mock(`export function unstable_cache(fn, keyParts) {
    const cache = new Map();
    return async (...args) => {
      const key = JSON.stringify([keyParts, args]);
      if (!cache.has(key)) cache.set(key, await fn(...args));
      return cache.get(key);
    };
  }`),
  "./steamPersistentCache": mock("export async function listFreshReportSnapshots(){return [{metadata:{appId:2}}];} export async function readPublishedReport(appId){return {metadata:{appId}};}"),
  "./gameAlternatives": mock("export function selectGameAlternatives(source,pool,now,hints){return [{appId:hints.has(2)?2:3,expiresAt:now+300000}];}"),
  "./loadIgdbAlternativeHints": mock("export async function loadIgdbAlternativeHints(){if(process.env.IGDB_ENABLED==='false'||process.env.MONETISATION_ENABLED==='true')throw Error('Disabled provider called');return new Set([2]);}"),
  "./assessmentRules": mock("export const ASSESSMENT_RULES={version:'test'};"),
};
registerHooks({resolve(specifier,context,next){
  return next(modules[specifier] ?? specifier,context);
}});
const {loadAlternatives}=await import("../lib/loadAlternatives.ts");

test("warm enriched recommendations are isolated from disabled and commercial requests", async()=>{
  const original={IGDB_ENABLED:process.env.IGDB_ENABLED,MONETISATION_ENABLED:process.env.MONETISATION_ENABLED};
  try {
    process.env.IGDB_ENABLED="true";
    process.env.MONETISATION_ENABLED="false";
    assert.equal((await loadAlternatives(1))[0]?.appId,2);
    process.env.IGDB_ENABLED="false";
    assert.equal((await loadAlternatives(1))[0]?.appId,3);
    process.env.IGDB_ENABLED="true";
    assert.equal((await loadAlternatives(1))[0]?.appId,2);
    process.env.MONETISATION_ENABLED="true";
    assert.equal((await loadAlternatives(1))[0]?.appId,3);
  } finally {
    for(const [key,value] of Object.entries(original)){
      if(value===undefined)delete process.env[key];else process.env[key]=value;
    }
  }
});
