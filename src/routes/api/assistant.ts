import { createFileRoute } from "@tanstack/react-router";

const MODEL = "gemini-3.5-flash-lite";
type Source = { name: string; url: string; snippet?: string; official?: boolean };

const BASE_SOURCES: Source[] = [
  { name: "الورشة", url: "https://alwarsha.heliopoliscore.com/ar" },
  { name: "Octane Marketplace", url: "https://marketplace.octane-tech.io/ar" },
  { name: "شاهين تاير", url: "https://www.shaheentire.com/" },
];

function decodeHtml(value: string) {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function cleanText(value: string, limit = 5000) {
  return decodeHtml(value).replace(/\s+/g, " ").trim().slice(0, limit);
}

function cleanHtml(html: string) {
  return cleanText(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " "),
  );
}

function isSafeWebUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !["facebook.com", "instagram.com", "youtube.com", "tiktok.com"].some((host) => url.hostname.endsWith(host));
  } catch {
    return false;
  }
}

function resolveSearchUrl(value: string) {
  const decoded = value.replace(/&amp;/g, "&");
  try {
    const parsed = new URL(decoded);
    const encoded = parsed.searchParams.get("u");
    if (parsed.hostname.endsWith("bing.com") && encoded?.startsWith("a1")) {
      return Buffer.from(encoded.slice(2), "base64url").toString("utf8");
    }
  } catch {
    // Keep the original URL when a search result cannot be decoded.
  }
  return decoded;
}

function isRelevantResult(query: string, title: string, snippet: string, url: string) {
  const terms = query.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((term) => term.length >= 3);
  const haystack = `${title} ${snippet} ${url}`.toLowerCase();
  return terms.length === 0 || terms.filter((term) => haystack.includes(term)).length >= Math.min(2, terms.length);
}

async function readPage(source: Source) {
  try {
    const response = await fetch(source.url, {
      signal: AbortSignal.timeout(5000),
      headers: { "User-Agent": "Fleet-GMC-Assistant/1.0" },
    });
    if (!response.ok) return `${source.name} (${source.url}): تعذر قراءة الصفحة الآن.\n${source.snippet || ""}`;
    return `${source.name} (${source.url}): ${cleanHtml(await response.text())}\n${source.snippet || ""}`;
  } catch {
    return `${source.name} (${source.url}): الصفحة غير متاحة مؤقتًا.\n${source.snippet || ""}`;
  }
}

async function searchWeb(query: string): Promise<Source[]> {
  const search = `${query} مصر أسعار قطع غيار سيارات`;
  try {
    const response = await fetch(`https://www.bing.com/search?setlang=ar&q=${encodeURIComponent(search)}`, {
      signal: AbortSignal.timeout(7000),
      headers: { "User-Agent": "Mozilla/5.0 (compatible; Fleet-GMC-Assistant/1.0)" },
    });
    if (!response.ok) return [];
    const html = await response.text();
    const results: Source[] = [];
    const pattern = /<li class="b_algo"[\s\S]*?<h2>\s*<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<p[^>]*>([\s\S]*?)<\/p>[\s\S]*?<\/li>/gi;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(html)) && results.length < 5) {
      const url = match[1] ? resolveSearchUrl(match[1]) : "";
      if (!url || !isSafeWebUrl(url) || BASE_SOURCES.some((source) => source.url === url)) continue;
      const name = cleanText(match[2] || "").slice(0, 120) || new URL(url).hostname;
      const snippet = cleanText(match[3] || "", 700);
      if (!isRelevantResult(query, name, snippet, url)) continue;
      results.push({ name, url, snippet });
    }
    return results;
  } catch {
    return [];
  }
}

async function handler({ request }: { request: Request }) {
  if (request.method !== "POST") return Response.json({ error: "استخدم POST" }, { status: 405 });
  let body: { message?: unknown; language?: unknown; history?: unknown };
  try { body = await request.json(); } catch { return Response.json({ error: "بيانات الطلب غير صحيحة" }, { status: 400 }); }
  const message = typeof body.message === "string" ? body.message.trim().slice(0, 1200) : "";
  if (!message) return Response.json({ error: "اكتب سؤالك أولًا" }, { status: 400 });
  const wantsSources = /\b(source|sources|citation|citations|link|links|url|urls)\b/i.test(message)
    || /(المصدر|المصادر|مصدرها|مصدره|هات\s+(?:لي\s+)?المصدر|ابعت\s+(?:لي\s+)?(?:المصدر|الرابط)|الرابط|اللينك|لينك|روابط)/i.test(message);
  const history = Array.isArray(body.history)
    ? body.history
      .filter((item): item is { role: "user" | "assistant"; content: string } => {
        if (!item || typeof item !== "object") return false;
        const candidate = item as { role?: unknown; content?: unknown };
        return (candidate.role === "user" || candidate.role === "assistant") && typeof candidate.content === "string";
      })
      .slice(-10)
      .map((item) => ({ role: item.role, content: item.content.slice(0, 1200) }))
    : [];

  const discovered = await searchWeb(message);
  const sources = discovered.length > 0 ? discovered : BASE_SOURCES;
  const searchStatus = discovered.length > 0
    ? "تم العثور على نتائج ويب مرتبطة بالسؤال."
    : "لم يتم العثور على نتائج ويب مرتبطة بالسؤال في هذه المحاولة؛ المصادر التالية صفحات مساعدة ثابتة وليست نتائج بحث مكتشفة.";
  const context = (await Promise.all(sources.map(readPage))).join("\n\n");
  const apiUrl = process.env["BUILT_IN_FORGE_API_URL"];
  const apiKey = process.env["BUILT_IN_FORGE_API_KEY"];
  if (!apiUrl || !apiKey) return Response.json({ error: "المساعد غير متاح حاليًا" }, { status: 503 });

  const system = `أنت مساعد Fleet GMC وبتتكلم مع المستخدم كإنسان فاهم وودود، مش كروبوت بيردد نص محفوظ. استخدم العربية المصرية الطبيعية لو المستخدم عربي، والإنجليزية لو المستخدم إنجليزي. ${searchStatus} لا تقل إنك بحثت في مصادر مكتشفة، ولا تنسب معلومة إلى نتيجة بحث، إلا إذا كانت موجودة في مصدر من نتائج البحث المباشر أدناه. إذا كانت كل المصادر من الصفحات المساعدة الثابتة، صرّح للمستخدم بأن البحث المباشر لم يُرجع نتيجة كافية. افهم سياق الكلام السابق: لو قال المستخدم «طب والسعر؟» أو «طيب قارنهم» أو «ونفس الكلام للتيبو؟» اربط سؤاله بآخر موضوع بدل ما تطلب منه إعادة كل التفاصيل. لا تبدأ كل رد بتحية أو تعريف بنفسك، ولا تكرر نفس المقدمة أو التعليمات. رد باختصار وبأسلوب نقاشي، واسأل سؤال متابعة واحدًا فقط عندما تكون معلومة أساسية ناقصة. لو المستخدم صححك، اعترف بالتصحيح وعدّل إجابتك مباشرة. البحث مفتوح على الويب وموجّه لمصر، لذلك ميّز بوضوح بين المصدر الرسمي، المتجر، الإعلان، والنتيجة العامة. لا تعرض سعرًا أو توافرًا أو عنوانًا كحقيقة مؤكدة إذا لم يذكره المصدر بوضوح؛ اعرض أكثر من نتيجة عند اختلاف الأسعار، واذكر تاريخ أو سياق السعر إن وُجد. لا تخترع معلومات. لا تذكر مصادر أو روابط أو عبارات مثل «المصدر» من تلقاء نفسك؛ اعرضها فقط إذا طلب المستخدم مصدرًا أو رابطًا في رسالته الحالية. لو لم تجد إجابة كافية، قل ذلك بصراحة واقترح الخطوة العملية التالية.

المصادر والنتائج المستخدمة:
${sources.map((source) => `${source.name}: ${source.url}${source.snippet ? ` — ${source.snippet}` : ""}`).join("\n")}

محتوى الصفحات:
${context}`;

  try {
    const response = await fetch(`${apiUrl}/v1/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 1200,
        messages: [
          { role: "system", content: system },
          ...history,
          { role: "user", content: message },
        ],
      }),
    });
    const result = await response.json() as { choices?: Array<{ message?: { content?: string } }>; error?: { message?: string } };
    const answer = result.choices?.[0]?.message?.content?.trim();
    if (!response.ok || !answer) throw new Error(result.error?.message || "empty response");
    return Response.json({ answer, sources: wantsSources ? sources : [], showSources: wantsSources });
  } catch (error) {
    console.error("assistant request failed", error);
    return Response.json({ error: "حصلت مشكلة مؤقتة في تشغيل المساعد. جرّب مرة ثانية." }, { status: 502 });
  }
}

export const Route = createFileRoute("/api/assistant")({
  server: { handlers: { POST: ({ request }) => handler({ request }) } },
});
