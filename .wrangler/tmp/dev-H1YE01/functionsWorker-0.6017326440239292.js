var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// .wrangler/tmp/pages-RwwZQP/functionsWorker-0.6017326440239292.mjs
var __defProp2 = Object.defineProperty;
var __name2 = /* @__PURE__ */ __name((target, value) => __defProp2(target, "name", { value, configurable: true }), "__name");
var USER_AGENT = "SEO-Sadara/1.0 (+public audit: homepage, robots.txt, sitemap.xml, llms.txt)";
var FETCH_TIMEOUT_MS = 1e4;
var MAX_BYTES = 3e5;
var MAX_AUX_BYTES = 1e5;
var MAX_REDIRECTS = 5;
var PENALTY = {
  critical: 14,
  warning: 6,
  info: 2
};
var NAMED_ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "-",
  mdash: "\u2014",
  lsquo: "'",
  rsquo: "'",
  ldquo: '"',
  rdquo: '"',
  hellip: "...",
  laquo: "\xAB",
  raquo: "\xBB",
  copy: "\xA9",
  reg: "\xAE",
  trade: "\u2122",
  lrm: "",
  rlm: ""
};
var RESPONSE_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};
function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: RESPONSE_HEADERS
  });
}
__name(jsonResponse, "jsonResponse");
__name2(jsonResponse, "jsonResponse");
function nowIso() {
  return (/* @__PURE__ */ new Date()).toISOString().replace(/\.\d{3}Z$/, "Z");
}
__name(nowIso, "nowIso");
__name2(nowIso, "nowIso");
function parseIpv4(host) {
  const parts = host.split(".");
  if (parts.length !== 4) return null;
  const octets = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    octets.push(n);
  }
  return octets;
}
__name(parseIpv4, "parseIpv4");
__name2(parseIpv4, "parseIpv4");
function isBlockedIpv4(octets) {
  const [a, b] = octets;
  if (a === 0) return true;
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a >= 224 && a <= 239) return true;
  return false;
}
__name(isBlockedIpv4, "isBlockedIpv4");
__name2(isBlockedIpv4, "isBlockedIpv4");
function expandIpv6(raw) {
  let addr = raw.toLowerCase();
  const zoneIdx = addr.indexOf("%");
  if (zoneIdx !== -1) addr = addr.slice(0, zoneIdx);
  const lastColon = addr.lastIndexOf(":");
  if (lastColon !== -1 && addr.slice(lastColon + 1).includes(".")) {
    const tail = parseIpv4(addr.slice(lastColon + 1));
    if (!tail) return null;
    const hi = (tail[0] << 8 | tail[1]).toString(16);
    const lo = (tail[2] << 8 | tail[3]).toString(16);
    addr = `${addr.slice(0, lastColon)}:${hi}:${lo}`;
  }
  const halves = addr.split("::");
  if (halves.length > 2) return null;
  const parseGroups = /* @__PURE__ */ __name2((segment) => {
    if (!segment) return [];
    const parts = segment.split(":");
    const out = [];
    for (const p of parts) {
      if (!/^[0-9a-f]{1,4}$/.test(p)) return null;
      out.push(parseInt(p, 16));
    }
    return out;
  }, "parseGroups");
  if (halves.length === 1) {
    const groups = parseGroups(halves[0]);
    return groups && groups.length === 8 ? groups : null;
  }
  const left = parseGroups(halves[0]);
  const right = parseGroups(halves[1]);
  if (!left || !right) return null;
  const missing = 8 - left.length - right.length;
  if (missing < 0) return null;
  return [...left, ...new Array(missing).fill(0), ...right];
}
__name(expandIpv6, "expandIpv6");
__name2(expandIpv6, "expandIpv6");
function isBlockedIpv6(raw) {
  const groups = expandIpv6(raw);
  if (!groups) return true;
  const isUnspecified = groups.every((g) => g === 0);
  if (isUnspecified) return true;
  const isLoopback = groups.slice(0, 7).every((g) => g === 0) && groups[7] === 1;
  if (isLoopback) return true;
  const first = groups[0];
  if ((first & 65024) === 64512) return true;
  if ((first & 65472) === 65152) return true;
  if ((first & 65280) === 65280) return true;
  const isV4Mapped = groups[0] === 0 && groups[1] === 0 && groups[2] === 0 && groups[3] === 0 && groups[4] === 0 && groups[5] === 65535;
  if (isV4Mapped) {
    const octets = [
      groups[6] >> 8 & 255,
      groups[6] & 255,
      groups[7] >> 8 & 255,
      groups[7] & 255
    ];
    return isBlockedIpv4(octets);
  }
  return false;
}
__name(isBlockedIpv6, "isBlockedIpv6");
__name2(isBlockedIpv6, "isBlockedIpv6");
function isPublicHost(hostname) {
  const clean = hostname.trim().toLowerCase().replace(/\.+$/, "");
  if (!clean) return false;
  if (clean === "localhost" || clean.endsWith(".localhost") || clean.endsWith(".local") || clean.endsWith(".internal")) {
    return false;
  }
  if (clean.includes(":")) {
    const unbracketed = clean.replace(/^\[|\]$/g, "");
    return !isBlockedIpv6(unbracketed);
  }
  const v4 = parseIpv4(clean);
  if (v4) {
    return !isBlockedIpv4(v4);
  }
  if (/^(?:0x[0-9a-f]+|\d+)$/i.test(clean)) {
    return false;
  }
  return true;
}
__name(isPublicHost, "isPublicHost");
__name2(isPublicHost, "isPublicHost");
function normalizeUrl(raw) {
  let trimmed = (raw || "").trim();
  if (!trimmed) {
    throw new Error("\u0627\u0643\u062A\u0628 \u0631\u0627\u0628\u0637 \u0627\u0644\u0645\u0648\u0642\u0639 \u0627\u0644\u0623\u0648\u0644");
  }
  if (!/^https?:\/\//i.test(trimmed)) {
    trimmed = `https://${trimmed}`;
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("\u0627\u0644\u0631\u0627\u0628\u0637 \u0645\u0634 \u0635\u0627\u0644\u062D");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:" || !parsed.hostname) {
    throw new Error("\u0627\u0644\u0631\u0627\u0628\u0637 \u0645\u0634 \u0635\u0627\u0644\u062D");
  }
  parsed.hash = "";
  return parsed.toString();
}
__name(normalizeUrl, "normalizeUrl");
__name2(normalizeUrl, "normalizeUrl");
function getCharset(contentType) {
  if (!contentType) return "utf-8";
  const match2 = contentType.match(/charset\s*=\s*["']?([^"';\s]+)/i);
  return match2 ? match2[1].toLowerCase() : "utf-8";
}
__name(getCharset, "getCharset");
__name2(getCharset, "getCharset");
function decodeBytes(bytes, charset) {
  try {
    return new TextDecoder(charset, { fatal: false }).decode(bytes);
  } catch {
    return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  }
}
__name(decodeBytes, "decodeBytes");
__name2(decodeBytes, "decodeBytes");
async function readBodyCapped(resp, maxBytes) {
  if (!resp.body) {
    const buf = new Uint8Array(await resp.arrayBuffer());
    return buf.length > maxBytes ? buf.subarray(0, maxBytes) : buf;
  }
  const reader = resp.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (total < maxBytes) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      const remaining = maxBytes - total;
      if (value.byteLength > remaining) {
        chunks.push(value.subarray(0, remaining));
        total += remaining;
        await reader.cancel().catch(() => {
        });
        break;
      }
      chunks.push(value);
      total += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}
__name(readBodyCapped, "readBodyCapped");
__name2(readBodyCapped, "readBodyCapped");
async function safeFetch(url, maxBytes = MAX_BYTES) {
  let currentUrl = url;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      let parsed;
      try {
        parsed = new URL(currentUrl);
      } catch {
        return {
          status: null,
          finalUrl: currentUrl,
          body: "",
          error: "\u0627\u0644\u0631\u0627\u0628\u0637 \u0645\u0634 \u0635\u0627\u0644\u062D"
        };
      }
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:" || !isPublicHost(parsed.hostname)) {
        return {
          status: null,
          finalUrl: currentUrl,
          body: "",
          error: "\u0627\u0644\u062F\u0648\u0645\u064A\u0646 \u0645\u0634 \u0628\u064A\u062A\u062D\u0644 \u0644\u0639\u0646\u0648\u0627\u0646 \u0639\u0627\u0645 (\u0623\u0648 \u0645\u062D\u0644\u064A/\u062E\u0627\u0635) \u2014 \u0627\u0644\u062A\u062D\u0644\u064A\u0644 \u0627\u0644\u062E\u0627\u0631\u062C\u064A \u0645\u0631\u0641\u0648\u0636 \u0644\u0644\u0623\u0645\u0627\u0646"
        };
      }
      const resp = await fetch(currentUrl, {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "text/html,application/xhtml+xml,text/plain,application/xml,*/*;q=0.8"
        }
      });
      if (resp.status >= 300 && resp.status < 400) {
        const location = resp.headers.get("location");
        if (!location) {
          return {
            status: resp.status,
            finalUrl: currentUrl,
            body: "",
            error: `\u0627\u0644\u0645\u0648\u0642\u0639 \u0631\u062F \u0628\u0640 HTTP ${resp.status}`
          };
        }
        if (hop === MAX_REDIRECTS) {
          return {
            status: resp.status,
            finalUrl: currentUrl,
            body: "",
            error: "\u0639\u062F\u062F \u0627\u0644\u062A\u062D\u0648\u064A\u0644\u0627\u062A (redirects) \u0623\u0643\u0628\u0631 \u0645\u0646 \u0627\u0644\u0645\u0633\u0645\u0648\u062D"
          };
        }
        await resp.body?.cancel().catch(() => {
        });
        currentUrl = new URL(location, currentUrl).toString();
        continue;
      }
      const bytes = await readBodyCapped(resp, Math.min(maxBytes, MAX_BYTES));
      const body = decodeBytes(bytes, getCharset(resp.headers.get("content-type")));
      const error = resp.status >= 400 ? `\u0627\u0644\u0645\u0648\u0642\u0639 \u0631\u062F \u0628\u0640 HTTP ${resp.status}` : "";
      return {
        status: resp.status,
        finalUrl: resp.url || currentUrl,
        body,
        error
      };
    }
    return {
      status: null,
      finalUrl: currentUrl,
      body: "",
      error: "\u0639\u062F\u062F \u0627\u0644\u062A\u062D\u0648\u064A\u0644\u0627\u062A (redirects) \u0623\u0643\u0628\u0631 \u0645\u0646 \u0627\u0644\u0645\u0633\u0645\u0648\u062D"
    };
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === "AbortError";
    const message = isTimeout ? "\u0627\u0646\u062A\u0647\u062A \u0645\u0647\u0644\u0629 \u0627\u0644\u0627\u062A\u0635\u0627\u0644 (10 \u062B\u0648\u0627\u0646\u064A)" : `\u0645\u0639\u0631\u0641\u0646\u0627\u0634 \u0646\u0648\u0635\u0644 \u0644\u0644\u0645\u0648\u0642\u0639: ${err instanceof Error ? `${err.name}: ${err.message}` : String(err)}`;
    return {
      status: null,
      finalUrl: currentUrl,
      body: "",
      error: message
    };
  } finally {
    clearTimeout(timer);
  }
}
__name(safeFetch, "safeFetch");
__name2(safeFetch, "safeFetch");
function decodeHtmlEntities(input) {
  return input.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (full, entity) => {
    const lower = entity.toLowerCase();
    if (lower.startsWith("#x")) {
      const cp = parseInt(lower.slice(2), 16);
      return Number.isFinite(cp) && cp >= 0 && cp <= 1114111 ? String.fromCodePoint(cp) : full;
    }
    if (lower.startsWith("#")) {
      const cp = parseInt(lower.slice(1), 10);
      return Number.isFinite(cp) && cp >= 0 && cp <= 1114111 ? String.fromCodePoint(cp) : full;
    }
    return lower in NAMED_ENTITIES ? NAMED_ENTITIES[lower] : full;
  });
}
__name(decodeHtmlEntities, "decodeHtmlEntities");
__name2(decodeHtmlEntities, "decodeHtmlEntities");
function parseAttributes(attrString) {
  const attrs = {};
  const attrRe = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match2;
  while ((match2 = attrRe.exec(attrString)) !== null) {
    const name = match2[1].toLowerCase();
    const rawVal = match2[2] ?? match2[3] ?? match2[4] ?? "";
    attrs[name] = decodeHtmlEntities(rawVal).trim();
  }
  return attrs;
}
__name(parseAttributes, "parseAttributes");
__name2(parseAttributes, "parseAttributes");
function stripTagsAndNormalize(fragment) {
  return decodeHtmlEntities(fragment.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}
__name(stripTagsAndNormalize, "stripTagsAndNormalize");
__name2(stripTagsAndNormalize, "stripTagsAndNormalize");
function extractSchemaTypes(html) {
  const types = [];
  const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
  let match2;
  while ((match2 = scriptRe.exec(html)) !== null) {
    const attrs = parseAttributes(match2[1]);
    const typeAttr = (attrs.type || "").toLowerCase();
    if (!typeAttr.includes("ld+json")) continue;
    const rawJson = match2[2].trim();
    if (!rawJson) continue;
    try {
      const data = JSON.parse(rawJson);
      const items = Array.isArray(data) ? data : [data];
      for (const item of items) {
        if (!item || typeof item !== "object") continue;
        const record = item;
        const graph = Array.isArray(record["@graph"]) ? record["@graph"] : [record];
        for (const node of graph) {
          if (!node || typeof node !== "object") continue;
          const t = node["@type"];
          if (typeof t === "string" && t.trim()) {
            types.push(t.trim());
          } else if (Array.isArray(t)) {
            for (const entry of t) {
              if (typeof entry === "string" && entry.trim()) {
                types.push(entry.trim());
              }
            }
          }
        }
      }
    } catch {
      types.push("(JSON-LD \u063A\u064A\u0631 \u0635\u0627\u0644\u062D)");
    }
  }
  return Array.from(new Set(types)).sort();
}
__name(extractSchemaTypes, "extractSchemaTypes");
__name2(extractSchemaTypes, "extractSchemaTypes");
function parseHtml(rawHtml) {
  const withoutComments = rawHtml.replace(/<!--[\s\S]*?-->/g, " ");
  let lang = "";
  const htmlTagMatch = withoutComments.match(/<html\b([^>]*)>/i);
  if (htmlTagMatch) {
    lang = parseAttributes(htmlTagMatch[1]).lang || "";
  }
  let title = "";
  const titleMatch = withoutComments.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i);
  if (titleMatch) {
    title = stripTagsAndNormalize(titleMatch[1]);
  }
  const meta = {};
  const metaRe = /<meta\b([^>]*)>/gi;
  let match2;
  while ((match2 = metaRe.exec(withoutComments)) !== null) {
    const attrs = parseAttributes(match2[1]);
    const key = (attrs.name || attrs.property || "").toLowerCase();
    if (key && attrs.content) {
      meta[key] = attrs.content;
    }
  }
  let canonical = "";
  const linkRe = /<link\b([^>]*)>/gi;
  while ((match2 = linkRe.exec(withoutComments)) !== null) {
    const attrs = parseAttributes(match2[1]);
    const relTokens = (attrs.rel || "").toLowerCase().split(/\s+/);
    if (relTokens.includes("canonical") && attrs.href) {
      canonical = attrs.href;
      break;
    }
  }
  const h1 = [];
  const h1Re = /<h1\b[^>]*>([\s\S]*?)<\/h1\s*>/gi;
  while ((match2 = h1Re.exec(withoutComments)) !== null) {
    const text = stripTagsAndNormalize(match2[1]);
    if (text) h1.push(text);
  }
  const h2 = [];
  const h2Re = /<h2\b[^>]*>([\s\S]*?)<\/h2\s*>/gi;
  while ((match2 = h2Re.exec(withoutComments)) !== null) {
    const text = stripTagsAndNormalize(match2[1]);
    if (text) h2.push(text);
  }
  const links = [];
  const anchorRe = /<a\b([^>]*)>/gi;
  while ((match2 = anchorRe.exec(withoutComments)) !== null) {
    const attrs = parseAttributes(match2[1]);
    if (attrs.href) {
      links.push(attrs.href);
    }
  }
  let images = 0;
  let imagesNoAlt = 0;
  const imgRe = /<img\b([^>]*)>/gi;
  while ((match2 = imgRe.exec(withoutComments)) !== null) {
    images += 1;
    const attrs = parseAttributes(match2[1]);
    if (!attrs.alt) {
      imagesNoAlt += 1;
    }
  }
  const schemaTypes = extractSchemaTypes(withoutComments);
  const visibleText = decodeHtmlEntities(
    withoutComments.replace(/<(script|style|noscript|svg|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ").replace(/<[^>]+>/g, " ")
  );
  const wordMatches = visibleText.match(/\S+/g);
  const wordCount = wordMatches ? wordMatches.length : 0;
  return {
    title,
    meta,
    h1,
    h2,
    links,
    canonical,
    lang,
    schemaTypes,
    images,
    imagesNoAlt,
    wordCount
  };
}
__name(parseHtml, "parseHtml");
__name2(parseHtml, "parseHtml");
async function analyzeUrl(rawUrl) {
  const url = normalizeUrl(rawUrl);
  const parsedOrigin = new URL(url).origin;
  const home = await safeFetch(url, MAX_BYTES);
  const result = {
    url,
    final_url: home.finalUrl,
    http_status: home.status,
    fetched_at: nowIso(),
    error: home.error,
    score: 0,
    checks: {},
    issues: []
  };
  if (!home.body) {
    result.issues.push({
      level: "critical",
      text: home.error || "\u0627\u0644\u0635\u0641\u062D\u0629 \u0641\u0627\u0636\u064A\u0629",
      fix: "\u0627\u062A\u0623\u0643\u062F \u0625\u0646 \u0627\u0644\u0645\u0648\u0642\u0639 \u0634\u063A\u0627\u0644 \u0648\u0645\u062A\u0627\u062D \u0644\u0644\u0639\u0627\u0645\u0629\u060C \u0648\u062C\u0631\u0651\u0628 \u062A\u0627\u0646\u064A."
    });
    return result;
  }
  const page = parseHtml(home.body);
  const finalParsed = new URL(home.finalUrl);
  const domain = finalParsed.hostname.toLowerCase();
  const origin = finalParsed.origin || parsedOrigin;
  const internal = [];
  const external = [];
  for (const href of page.links) {
    if (/^(mailto:|tel:|javascript:|data:)/i.test(href.trim())) {
      continue;
    }
    let resolved;
    try {
      resolved = new URL(href, home.finalUrl);
    } catch {
      continue;
    }
    if (resolved.protocol !== "http:" && resolved.protocol !== "https:") {
      continue;
    }
    if (resolved.hostname.toLowerCase() === domain) {
      internal.push(resolved.toString());
    } else {
      external.push(resolved.toString());
    }
  }
  const [robots, llms] = await Promise.all([
    safeFetch(`${origin}/robots.txt`, MAX_AUX_BYTES),
    safeFetch(`${origin}/llms.txt`, MAX_AUX_BYTES)
  ]);
  const hasRobots = robots.status === 200 && robots.body.trim().length > 0;
  let sitemapUrl = `${origin}/sitemap.xml`;
  if (hasRobots) {
    const smMatch = robots.body.match(/^sitemap:\s*(\S+)/im);
    if (smMatch) {
      try {
        const resolved = new URL(smMatch[1], origin);
        if ((resolved.protocol === "http:" || resolved.protocol === "https:") && isPublicHost(resolved.hostname)) {
          sitemapUrl = resolved.toString();
        }
      } catch {
      }
    }
  }
  const sitemap = await safeFetch(sitemapUrl, MAX_BYTES);
  const hasSitemap = sitemap.status === 200 && /<(?:urlset|sitemapindex)\b/i.test(sitemap.body);
  const sitemapUrls = hasSitemap ? (sitemap.body.match(/<loc>/gi) || []).length : 0;
  const hasLlms = llms.status === 200 && llms.body.trim().length > 0 && !llms.body.slice(0, 200).toLowerCase().includes("<html");
  const metaDesc = page.meta.description || "";
  const checks = {
    https: home.finalUrl.startsWith("https://"),
    title: page.title,
    title_len: page.title.length,
    meta_description: metaDesc,
    meta_description_len: metaDesc.length,
    h1: page.h1.slice(0, 5),
    h1_count: page.h1.length,
    h2_count: page.h2.length,
    canonical: page.canonical,
    lang: page.lang,
    og_title: page.meta["og:title"] || "",
    og_description: page.meta["og:description"] || "",
    word_count: page.wordCount,
    internal_links: internal.length,
    external_links: external.length,
    internal_link_samples: Array.from(new Set(internal)).sort().slice(0, 15),
    images: page.images,
    images_no_alt: page.imagesNoAlt,
    schema_types: page.schemaTypes,
    robots_txt: hasRobots,
    sitemap: hasSitemap,
    sitemap_url: sitemapUrl,
    sitemap_urls: sitemapUrls,
    llms_txt: hasLlms
  };
  result.checks = checks;
  const issues = [];
  const addIssue = /* @__PURE__ */ __name2((level, text, fix) => {
    issues.push({ level, text, fix });
  }, "addIssue");
  if (!checks.https) {
    addIssue("critical", "\u0627\u0644\u0645\u0648\u0642\u0639 \u0645\u0634 HTTPS", "\u0641\u0639\u0651\u0644 \u0634\u0647\u0627\u062F\u0629 SSL \u0648\u062D\u0648\u0651\u0644 \u0643\u0644 \u0627\u0644\u0631\u0648\u0627\u0628\u0637 \u0644\u0640 https.");
  }
  if (!page.title) {
    addIssue(
      "critical",
      "\u0645\u0641\u064A\u0634 \u0639\u0646\u0648\u0627\u0646 \u0635\u0641\u062D\u0629 (title)",
      "\u0627\u0643\u062A\u0628 \u0639\u0646\u0648\u0627\u0646 \u0648\u0627\u0636\u062D \u0641\u064A\u0647 \u0627\u0644\u0645\u0646\u062A\u062C \u0648\u0627\u0644\u0641\u0627\u064A\u062F\u0629 \u0627\u0644\u0623\u0633\u0627\u0633\u064A\u0629."
    );
  } else if (page.title.length < 15 || page.title.length > 65) {
    addIssue(
      "warning",
      `\u0637\u0648\u0644 \u0627\u0644\u0639\u0646\u0648\u0627\u0646 ${page.title.length} \u062D\u0631\u0641 (\u0627\u0644\u0645\u062B\u0627\u0644\u064A 15\u201365)`,
      "\u0642\u0635\u0651\u0631 \u0623\u0648 \u0648\u0636\u0651\u062D \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0648\u062D\u0637 \u0627\u0644\u0643\u0644\u0645\u0629 \u0627\u0644\u0623\u0633\u0627\u0633\u064A\u0629 \u0628\u062F\u0631\u064A."
    );
  }
  if (!metaDesc) {
    addIssue(
      "critical",
      "\u0645\u0641\u064A\u0634 meta description",
      "\u0627\u0643\u062A\u0628 \u0648\u0635\u0641 140\u2013160 \u062D\u0631\u0641 \u064A\u0628\u064A\u0639 \u0627\u0644\u0646\u0642\u0631\u0629 \u0645\u0646 \u0646\u062A\u0627\u0626\u062C \u0627\u0644\u0628\u062D\u062B."
    );
  } else if (metaDesc.length < 70 || metaDesc.length > 170) {
    addIssue(
      "warning",
      `\u0637\u0648\u0644 \u0627\u0644\u0648\u0635\u0641 ${metaDesc.length} \u062D\u0631\u0641 (\u0627\u0644\u0645\u062B\u0627\u0644\u064A 140\u2013160)`,
      "\u0638\u0628\u0637 \u0627\u0644\u0648\u0635\u0641: \u0645\u0634\u0643\u0644\u0629 + \u062D\u0644 + \u062F\u0639\u0648\u0629 \u0644\u0641\u0639\u0644."
    );
  }
  if (page.h1.length === 0) {
    addIssue(
      "critical",
      "\u0645\u0641\u064A\u0634 H1 \u0641\u064A \u0627\u0644\u0635\u0641\u062D\u0629 \u0627\u0644\u0631\u0626\u064A\u0633\u064A\u0629",
      "\u0636\u064A\u0641 H1 \u0648\u0627\u062D\u062F \u0628\u064A\u0642\u0648\u0644 \u0627\u0644\u0645\u0646\u062A\u062C \u0628\u064A\u0639\u0645\u0644 \u0625\u064A\u0647 \u0648\u0644\u0645\u064A\u0646."
    );
  } else if (page.h1.length > 1) {
    addIssue("warning", `\u0641\u064A\u0647 ${page.h1.length} \u0639\u0646\u0627\u0635\u0631 H1`, "\u062E\u0644\u064A H1 \u0648\u0627\u062D\u062F \u0648\u0627\u0644\u0628\u0627\u0642\u064A H2.");
  }
  if (!page.canonical) {
    addIssue(
      "warning",
      "\u0645\u0641\u064A\u0634 canonical",
      "\u0636\u064A\u0641 canonical \u0644\u0644\u0631\u0627\u0628\u0637 \u0627\u0644\u0623\u0633\u0627\u0633\u064A \u0639\u0634\u0627\u0646 \u062A\u0645\u0646\u0639 \u0627\u0644\u062A\u0643\u0631\u0627\u0631."
    );
  }
  if (!checks.og_title) {
    addIssue(
      "warning",
      "\u0645\u0641\u064A\u0634 Open Graph",
      "\u0636\u064A\u0641 og:title \u0648og:description \u0648og:image \u0644\u0644\u0645\u0634\u0627\u0631\u0643\u0629 \u0648\u0627\u0644\u0627\u0642\u062A\u0628\u0627\u0633."
    );
  }
  if (page.schemaTypes.length === 0) {
    addIssue(
      "warning",
      "\u0645\u0641\u064A\u0634 \u0628\u064A\u0627\u0646\u0627\u062A \u0645\u0646\u0638\u0645\u0629 (Schema)",
      "\u0636\u064A\u0641 Organization + SoftwareApplication JSON-LD."
    );
  }
  if (!hasRobots) {
    addIssue("warning", "\u0645\u0641\u064A\u0634 robots.txt", "\u0627\u0646\u0634\u0626 robots.txt \u0648\u0627\u0630\u0643\u0631 \u0641\u064A\u0647 \u0631\u0627\u0628\u0637 \u0627\u0644\u0640 sitemap.");
  }
  if (!hasSitemap) {
    addIssue(
      "critical",
      "\u0645\u0641\u064A\u0634 sitemap.xml \u0634\u063A\u0627\u0644",
      "\u0648\u0644\u0651\u062F sitemap \u0648\u0627\u0631\u0628\u0637\u0647 \u0641\u064A robots.txt \u0648Search Console."
    );
  }
  if (!hasLlms) {
    addIssue(
      "info",
      "\u0645\u0641\u064A\u0634 llms.txt",
      "\u0645\u0644\u0641 \u0627\u062E\u062A\u064A\u0627\u0631\u064A \u0628\u064A\u0644\u062E\u0635 \u0645\u0648\u0642\u0639\u0643 \u0644\u0648\u0643\u0644\u0627\u0621 AI \u2014 \u0628\u0646\u0648\u0644\u0651\u062F\u0647\u0648\u0644\u0643 \u0641\u064A \u0627\u0644\u0645\u0633\u0648\u062F\u0627\u062A\u060C \u0645\u0634 \u0639\u0627\u0645\u0644 \u062A\u0631\u062A\u064A\u0628 \u0633\u062D\u0631\u064A."
    );
  }
  if (page.wordCount < 300) {
    addIssue(
      "warning",
      `\u0645\u062D\u062A\u0648\u0649 \u0627\u0644\u0635\u0641\u062D\u0629 \u0642\u0644\u064A\u0644 (${page.wordCount} \u0643\u0644\u0645\u0629)`,
      "\u0632\u0648\u0651\u062F \u0634\u0631\u062D \u0627\u0644\u0645\u0646\u062A\u062C \u0648\u062D\u0627\u0644\u0627\u062A \u0627\u0644\u0627\u0633\u062A\u062E\u062F\u0627\u0645 \u0648\u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u0627\u0644\u0634\u0627\u0626\u0639\u0629."
    );
  }
  if (internal.length < 5) {
    addIssue(
      "warning",
      `\u0631\u0648\u0627\u0628\u0637 \u062F\u0627\u062E\u0644\u064A\u0629 \u0642\u0644\u064A\u0644\u0629 (${internal.length})`,
      "\u0627\u0631\u0628\u0637 \u0627\u0644\u0631\u0626\u064A\u0633\u064A\u0629 \u0628\u0635\u0641\u062D\u0627\u062A \u0627\u0644\u0645\u0642\u0627\u0631\u0646\u0629 \u0648\u062D\u0627\u0644\u0627\u062A \u0627\u0644\u0627\u0633\u062A\u062E\u062F\u0627\u0645 \u0648\u0627\u0644\u0623\u0633\u0639\u0627\u0631."
    );
  }
  if (page.images > 0 && page.imagesNoAlt > 0) {
    addIssue(
      "info",
      `${page.imagesNoAlt} \u0635\u0648\u0631\u0629 \u0645\u0646 \u063A\u064A\u0631 alt`,
      "\u0627\u0643\u062A\u0628 alt \u0648\u0635\u0641\u064A \u0644\u0643\u0644 \u0635\u0648\u0631\u0629 \u0645\u0647\u0645\u0629."
    );
  }
  if (!page.lang) {
    addIssue(
      "info",
      "\u0645\u0641\u064A\u0634 lang \u0639\u0644\u0649 \u0648\u0633\u0645 html",
      "\u062D\u062F\u062F \u0644\u063A\u0629 \u0627\u0644\u0635\u0641\u062D\u0629 (ar/en) \u0644\u0645\u062D\u0631\u0643\u0627\u062A \u0627\u0644\u0628\u062D\u062B \u0648\u0642\u0627\u0631\u0626\u0627\u062A \u0627\u0644\u0634\u0627\u0634\u0629."
    );
  }
  const penalty = issues.reduce((sum, issue) => sum + PENALTY[issue.level], 0);
  result.issues = issues;
  result.score = Math.max(5, 100 - penalty);
  return result;
}
__name(analyzeUrl, "analyzeUrl");
__name2(analyzeUrl, "analyzeUrl");
async function handleAnalyze(rawUrl) {
  let normalized;
  try {
    normalized = normalizeUrl(rawUrl);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : "\u0627\u0644\u0631\u0627\u0628\u0637 \u0645\u0634 \u0635\u0627\u0644\u062D" },
      400
    );
  }
  if (!isPublicHost(new URL(normalized).hostname)) {
    return jsonResponse(
      { error: "\u0627\u0644\u062F\u0648\u0645\u064A\u0646 \u0645\u0634 \u0628\u064A\u062A\u062D\u0644 \u0644\u0639\u0646\u0648\u0627\u0646 \u0639\u0627\u0645 (\u0623\u0648 \u0645\u062D\u0644\u064A/\u062E\u0627\u0635) \u2014 \u0627\u0644\u062A\u062D\u0644\u064A\u0644 \u0627\u0644\u062E\u0627\u0631\u062C\u064A \u0645\u0631\u0641\u0648\u0636 \u0644\u0644\u0623\u0645\u0627\u0646" },
      400
    );
  }
  const result = await analyzeUrl(normalized);
  return jsonResponse(result, 200);
}
__name(handleAnalyze, "handleAnalyze");
__name2(handleAnalyze, "handleAnalyze");
async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: RESPONSE_HEADERS
  });
}
__name(onRequestOptions, "onRequestOptions");
__name2(onRequestOptions, "onRequestOptions");
async function onRequestGet(context) {
  const reqUrl = new URL(context.request.url);
  const target = reqUrl.searchParams.get("url") || "";
  return handleAnalyze(target);
}
__name(onRequestGet, "onRequestGet");
__name2(onRequestGet, "onRequestGet");
async function onRequestPost(context) {
  let payload;
  try {
    payload = await context.request.json();
  } catch {
    return jsonResponse({ error: "\u0637\u0644\u0628 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D \u2014 \u0623\u0631\u0633\u0644 JSON \u0641\u064A\u0647 \u0627\u0644\u062D\u0642\u0644 url." }, 400);
  }
  const rawUrl = payload && typeof payload === "object" && "url" in payload ? payload.url : "";
  if (typeof rawUrl !== "string") {
    return jsonResponse({ error: "\u0627\u0643\u062A\u0628 \u0631\u0627\u0628\u0637 \u0627\u0644\u0645\u0648\u0642\u0639 \u0627\u0644\u0623\u0648\u0644" }, 400);
  }
  return handleAnalyze(rawUrl);
}
__name(onRequestPost, "onRequestPost");
__name2(onRequestPost, "onRequestPost");
var routes = [
  {
    routePath: "/api/analyze",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet]
  },
  {
    routePath: "/api/analyze",
    mountPath: "/api",
    method: "OPTIONS",
    middlewares: [],
    modules: [onRequestOptions]
  },
  {
    routePath: "/api/analyze",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost]
  }
];
function lexer(str) {
  var tokens = [];
  var i = 0;
  while (i < str.length) {
    var char = str[i];
    if (char === "*" || char === "+" || char === "?") {
      tokens.push({ type: "MODIFIER", index: i, value: str[i++] });
      continue;
    }
    if (char === "\\") {
      tokens.push({ type: "ESCAPED_CHAR", index: i++, value: str[i++] });
      continue;
    }
    if (char === "{") {
      tokens.push({ type: "OPEN", index: i, value: str[i++] });
      continue;
    }
    if (char === "}") {
      tokens.push({ type: "CLOSE", index: i, value: str[i++] });
      continue;
    }
    if (char === ":") {
      var name = "";
      var j = i + 1;
      while (j < str.length) {
        var code = str.charCodeAt(j);
        if (
          // `0-9`
          code >= 48 && code <= 57 || // `A-Z`
          code >= 65 && code <= 90 || // `a-z`
          code >= 97 && code <= 122 || // `_`
          code === 95
        ) {
          name += str[j++];
          continue;
        }
        break;
      }
      if (!name)
        throw new TypeError("Missing parameter name at ".concat(i));
      tokens.push({ type: "NAME", index: i, value: name });
      i = j;
      continue;
    }
    if (char === "(") {
      var count = 1;
      var pattern = "";
      var j = i + 1;
      if (str[j] === "?") {
        throw new TypeError('Pattern cannot start with "?" at '.concat(j));
      }
      while (j < str.length) {
        if (str[j] === "\\") {
          pattern += str[j++] + str[j++];
          continue;
        }
        if (str[j] === ")") {
          count--;
          if (count === 0) {
            j++;
            break;
          }
        } else if (str[j] === "(") {
          count++;
          if (str[j + 1] !== "?") {
            throw new TypeError("Capturing groups are not allowed at ".concat(j));
          }
        }
        pattern += str[j++];
      }
      if (count)
        throw new TypeError("Unbalanced pattern at ".concat(i));
      if (!pattern)
        throw new TypeError("Missing pattern at ".concat(i));
      tokens.push({ type: "PATTERN", index: i, value: pattern });
      i = j;
      continue;
    }
    tokens.push({ type: "CHAR", index: i, value: str[i++] });
  }
  tokens.push({ type: "END", index: i, value: "" });
  return tokens;
}
__name(lexer, "lexer");
__name2(lexer, "lexer");
function parse(str, options) {
  if (options === void 0) {
    options = {};
  }
  var tokens = lexer(str);
  var _a = options.prefixes, prefixes = _a === void 0 ? "./" : _a, _b = options.delimiter, delimiter = _b === void 0 ? "/#?" : _b;
  var result = [];
  var key = 0;
  var i = 0;
  var path = "";
  var tryConsume = /* @__PURE__ */ __name2(function(type) {
    if (i < tokens.length && tokens[i].type === type)
      return tokens[i++].value;
  }, "tryConsume");
  var mustConsume = /* @__PURE__ */ __name2(function(type) {
    var value2 = tryConsume(type);
    if (value2 !== void 0)
      return value2;
    var _a2 = tokens[i], nextType = _a2.type, index = _a2.index;
    throw new TypeError("Unexpected ".concat(nextType, " at ").concat(index, ", expected ").concat(type));
  }, "mustConsume");
  var consumeText = /* @__PURE__ */ __name2(function() {
    var result2 = "";
    var value2;
    while (value2 = tryConsume("CHAR") || tryConsume("ESCAPED_CHAR")) {
      result2 += value2;
    }
    return result2;
  }, "consumeText");
  var isSafe = /* @__PURE__ */ __name2(function(value2) {
    for (var _i = 0, delimiter_1 = delimiter; _i < delimiter_1.length; _i++) {
      var char2 = delimiter_1[_i];
      if (value2.indexOf(char2) > -1)
        return true;
    }
    return false;
  }, "isSafe");
  var safePattern = /* @__PURE__ */ __name2(function(prefix2) {
    var prev = result[result.length - 1];
    var prevText = prefix2 || (prev && typeof prev === "string" ? prev : "");
    if (prev && !prevText) {
      throw new TypeError('Must have text between two parameters, missing text after "'.concat(prev.name, '"'));
    }
    if (!prevText || isSafe(prevText))
      return "[^".concat(escapeString(delimiter), "]+?");
    return "(?:(?!".concat(escapeString(prevText), ")[^").concat(escapeString(delimiter), "])+?");
  }, "safePattern");
  while (i < tokens.length) {
    var char = tryConsume("CHAR");
    var name = tryConsume("NAME");
    var pattern = tryConsume("PATTERN");
    if (name || pattern) {
      var prefix = char || "";
      if (prefixes.indexOf(prefix) === -1) {
        path += prefix;
        prefix = "";
      }
      if (path) {
        result.push(path);
        path = "";
      }
      result.push({
        name: name || key++,
        prefix,
        suffix: "",
        pattern: pattern || safePattern(prefix),
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    var value = char || tryConsume("ESCAPED_CHAR");
    if (value) {
      path += value;
      continue;
    }
    if (path) {
      result.push(path);
      path = "";
    }
    var open = tryConsume("OPEN");
    if (open) {
      var prefix = consumeText();
      var name_1 = tryConsume("NAME") || "";
      var pattern_1 = tryConsume("PATTERN") || "";
      var suffix = consumeText();
      mustConsume("CLOSE");
      result.push({
        name: name_1 || (pattern_1 ? key++ : ""),
        pattern: name_1 && !pattern_1 ? safePattern(prefix) : pattern_1,
        prefix,
        suffix,
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    mustConsume("END");
  }
  return result;
}
__name(parse, "parse");
__name2(parse, "parse");
function match(str, options) {
  var keys = [];
  var re = pathToRegexp(str, keys, options);
  return regexpToFunction(re, keys, options);
}
__name(match, "match");
__name2(match, "match");
function regexpToFunction(re, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.decode, decode = _a === void 0 ? function(x) {
    return x;
  } : _a;
  return function(pathname) {
    var m = re.exec(pathname);
    if (!m)
      return false;
    var path = m[0], index = m.index;
    var params = /* @__PURE__ */ Object.create(null);
    var _loop_1 = /* @__PURE__ */ __name2(function(i2) {
      if (m[i2] === void 0)
        return "continue";
      var key = keys[i2 - 1];
      if (key.modifier === "*" || key.modifier === "+") {
        params[key.name] = m[i2].split(key.prefix + key.suffix).map(function(value) {
          return decode(value, key);
        });
      } else {
        params[key.name] = decode(m[i2], key);
      }
    }, "_loop_1");
    for (var i = 1; i < m.length; i++) {
      _loop_1(i);
    }
    return { path, index, params };
  };
}
__name(regexpToFunction, "regexpToFunction");
__name2(regexpToFunction, "regexpToFunction");
function escapeString(str) {
  return str.replace(/([.+*?=^!:${}()[\]|/\\])/g, "\\$1");
}
__name(escapeString, "escapeString");
__name2(escapeString, "escapeString");
function flags(options) {
  return options && options.sensitive ? "" : "i";
}
__name(flags, "flags");
__name2(flags, "flags");
function regexpToRegexp(path, keys) {
  if (!keys)
    return path;
  var groupsRegex = /\((?:\?<(.*?)>)?(?!\?)/g;
  var index = 0;
  var execResult = groupsRegex.exec(path.source);
  while (execResult) {
    keys.push({
      // Use parenthesized substring match if available, index otherwise
      name: execResult[1] || index++,
      prefix: "",
      suffix: "",
      modifier: "",
      pattern: ""
    });
    execResult = groupsRegex.exec(path.source);
  }
  return path;
}
__name(regexpToRegexp, "regexpToRegexp");
__name2(regexpToRegexp, "regexpToRegexp");
function arrayToRegexp(paths, keys, options) {
  var parts = paths.map(function(path) {
    return pathToRegexp(path, keys, options).source;
  });
  return new RegExp("(?:".concat(parts.join("|"), ")"), flags(options));
}
__name(arrayToRegexp, "arrayToRegexp");
__name2(arrayToRegexp, "arrayToRegexp");
function stringToRegexp(path, keys, options) {
  return tokensToRegexp(parse(path, options), keys, options);
}
__name(stringToRegexp, "stringToRegexp");
__name2(stringToRegexp, "stringToRegexp");
function tokensToRegexp(tokens, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.strict, strict = _a === void 0 ? false : _a, _b = options.start, start = _b === void 0 ? true : _b, _c = options.end, end = _c === void 0 ? true : _c, _d = options.encode, encode = _d === void 0 ? function(x) {
    return x;
  } : _d, _e = options.delimiter, delimiter = _e === void 0 ? "/#?" : _e, _f = options.endsWith, endsWith = _f === void 0 ? "" : _f;
  var endsWithRe = "[".concat(escapeString(endsWith), "]|$");
  var delimiterRe = "[".concat(escapeString(delimiter), "]");
  var route = start ? "^" : "";
  for (var _i = 0, tokens_1 = tokens; _i < tokens_1.length; _i++) {
    var token = tokens_1[_i];
    if (typeof token === "string") {
      route += escapeString(encode(token));
    } else {
      var prefix = escapeString(encode(token.prefix));
      var suffix = escapeString(encode(token.suffix));
      if (token.pattern) {
        if (keys)
          keys.push(token);
        if (prefix || suffix) {
          if (token.modifier === "+" || token.modifier === "*") {
            var mod = token.modifier === "*" ? "?" : "";
            route += "(?:".concat(prefix, "((?:").concat(token.pattern, ")(?:").concat(suffix).concat(prefix, "(?:").concat(token.pattern, "))*)").concat(suffix, ")").concat(mod);
          } else {
            route += "(?:".concat(prefix, "(").concat(token.pattern, ")").concat(suffix, ")").concat(token.modifier);
          }
        } else {
          if (token.modifier === "+" || token.modifier === "*") {
            throw new TypeError('Can not repeat "'.concat(token.name, '" without a prefix and suffix'));
          }
          route += "(".concat(token.pattern, ")").concat(token.modifier);
        }
      } else {
        route += "(?:".concat(prefix).concat(suffix, ")").concat(token.modifier);
      }
    }
  }
  if (end) {
    if (!strict)
      route += "".concat(delimiterRe, "?");
    route += !options.endsWith ? "$" : "(?=".concat(endsWithRe, ")");
  } else {
    var endToken = tokens[tokens.length - 1];
    var isEndDelimited = typeof endToken === "string" ? delimiterRe.indexOf(endToken[endToken.length - 1]) > -1 : endToken === void 0;
    if (!strict) {
      route += "(?:".concat(delimiterRe, "(?=").concat(endsWithRe, "))?");
    }
    if (!isEndDelimited) {
      route += "(?=".concat(delimiterRe, "|").concat(endsWithRe, ")");
    }
  }
  return new RegExp(route, flags(options));
}
__name(tokensToRegexp, "tokensToRegexp");
__name2(tokensToRegexp, "tokensToRegexp");
function pathToRegexp(path, keys, options) {
  if (path instanceof RegExp)
    return regexpToRegexp(path, keys);
  if (Array.isArray(path))
    return arrayToRegexp(path, keys, options);
  return stringToRegexp(path, keys, options);
}
__name(pathToRegexp, "pathToRegexp");
__name2(pathToRegexp, "pathToRegexp");
var escapeRegex = /[.+?^${}()|[\]\\]/g;
function* executeRequest(request) {
  const requestPath = new URL(request.url).pathname;
  for (const route of [...routes].reverse()) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath);
    const mountMatchResult = mountMatcher(requestPath);
    if (matchResult && mountMatchResult) {
      for (const handler of route.middlewares.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path: mountMatchResult.path
        };
      }
    }
  }
  for (const route of routes) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: true
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath);
    const mountMatchResult = mountMatcher(requestPath);
    if (matchResult && mountMatchResult && route.modules.length) {
      for (const handler of route.modules.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path: matchResult.path
        };
      }
      break;
    }
  }
}
__name(executeRequest, "executeRequest");
__name2(executeRequest, "executeRequest");
var pages_template_worker_default = {
  async fetch(originalRequest, env, workerContext) {
    let request = originalRequest;
    const handlerIterator = executeRequest(request);
    let data = {};
    let isFailOpen = false;
    const next = /* @__PURE__ */ __name2(async (input, init) => {
      if (input !== void 0) {
        let url = input;
        if (typeof input === "string") {
          url = new URL(input, request.url).toString();
        }
        request = new Request(url, init);
      }
      const result = handlerIterator.next();
      if (result.done === false) {
        const { handler, params, path } = result.value;
        const context = {
          request: new Request(request.clone()),
          functionPath: path,
          next,
          params,
          get data() {
            return data;
          },
          set data(value) {
            if (typeof value !== "object" || value === null) {
              throw new Error("context.data must be an object");
            }
            data = value;
          },
          env,
          waitUntil: workerContext.waitUntil.bind(workerContext),
          passThroughOnException: /* @__PURE__ */ __name2(() => {
            isFailOpen = true;
          }, "passThroughOnException")
        };
        const response = await handler(context);
        if (!(response instanceof Response)) {
          throw new Error("Your Pages function should return a Response");
        }
        return cloneResponse(response);
      } else if ("ASSETS") {
        const response = await env["ASSETS"].fetch(request);
        return cloneResponse(response);
      } else {
        const response = await fetch(request);
        return cloneResponse(response);
      }
    }, "next");
    try {
      return await next();
    } catch (error) {
      if (isFailOpen) {
        const response = await env["ASSETS"].fetch(request);
        return cloneResponse(response);
      }
      throw error;
    }
  }
};
var cloneResponse = /* @__PURE__ */ __name2((response) => (
  // https://fetch.spec.whatwg.org/#null-body-status
  new Response(
    [101, 204, 205, 304].includes(response.status) ? null : response.body,
    response
  )
), "cloneResponse");
var drainBody = /* @__PURE__ */ __name2(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
__name2(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name2(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    return Response.json(error, {
      status: 500,
      headers: { "MF-Experimental-Error-Stack": "true" }
    });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = pages_template_worker_default;
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
__name2(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
__name2(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");
__name2(__facade_invoke__, "__facade_invoke__");
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  static {
    __name(this, "___Facade_ScheduledController__");
  }
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  static {
    __name2(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name2(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name2(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
__name2(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name2((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name2((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
__name2(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;

// node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody2 = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default2 = drainBody2;

// node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError2(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError2(e.cause)
  };
}
__name(reduceError2, "reduceError");
var jsonError2 = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError2(e);
    return Response.json(error, {
      status: 500,
      headers: { "MF-Experimental-Error-Stack": "true" }
    });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default2 = jsonError2;

// .wrangler/tmp/bundle-3IFfll/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__2 = [
  middleware_ensure_req_body_drained_default2,
  middleware_miniflare3_json_error_default2
];
var middleware_insertion_facade_default2 = middleware_loader_entry_default;

// node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__2 = [];
function __facade_register__2(...args) {
  __facade_middleware__2.push(...args.flat());
}
__name(__facade_register__2, "__facade_register__");
function __facade_invokeChain__2(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__2(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__2, "__facade_invokeChain__");
function __facade_invoke__2(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__2(request, env, ctx, dispatch, [
    ...__facade_middleware__2,
    finalMiddleware
  ]);
}
__name(__facade_invoke__2, "__facade_invoke__");

// .wrangler/tmp/bundle-3IFfll/middleware-loader.entry.ts
var __Facade_ScheduledController__2 = class ___Facade_ScheduledController__2 {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__2)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler2(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__2 === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__2.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__2) {
    __facade_register__2(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__2(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__2(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler2, "wrapExportedHandler");
function wrapWorkerEntrypoint2(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__2 === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__2.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__2) {
    __facade_register__2(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__2(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__2(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint2, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY2;
if (typeof middleware_insertion_facade_default2 === "object") {
  WRAPPED_ENTRY2 = wrapExportedHandler2(middleware_insertion_facade_default2);
} else if (typeof middleware_insertion_facade_default2 === "function") {
  WRAPPED_ENTRY2 = wrapWorkerEntrypoint2(middleware_insertion_facade_default2);
}
var middleware_loader_entry_default2 = WRAPPED_ENTRY2;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__2 as __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default2 as default
};
//# sourceMappingURL=functionsWorker-0.6017326440239292.js.map
