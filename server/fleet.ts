const SCRIPT_URL = process.env.FLEET_APPS_SCRIPT_URL ||
  "https://script.google.com/macros/s/AKfycbxiucp_OR6ze8_A-LDOvyPWXO_mRJQQ1Dqz0NaukxyG2xlEpxpEWXB3jc9h40r2EMESZw/exec";

const headers = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
};

const actions = new Set([
  "login", "getFleet", "getMaintenance", "getMaintenanceNeeds", "getReferenceData",
  "getLicenses", "getViolations", "getViolationsNaql", "getViolationsReg", "getViolationsNaqlReg", "getInsurance", "addRecord", "updateRecord", "deleteRecord",
]);

function error(message: string, status: number) {
  return Response.json({ success: false, error: message }, { status, headers });
}

export async function relayFleet(request: Request, send: typeof fetch = fetch): Promise<Response> {
  let data: Record<string, unknown>;
  if (request.method === "POST") {
    const text = await request.text();
    if (text.length > 2_000_000) return error("حجم البيانات أكبر من المسموح", 413);
    try {
      const parsed: unknown = JSON.parse(text);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return error("بيانات الطلب غير صحيحة", 400);
      data = parsed as Record<string, unknown>;
    } catch {
      return error("بيانات الطلب غير صحيحة", 400);
    }
  } else {
    data = Object.fromEntries(new URL(request.url).searchParams);
  }
  if (typeof data['action'] !== "string" || !actions.has(data['action'])) return error("العملية غير معروفة", 400);
  if (data['action'] !== "login" && (typeof data['token'] !== "string" || !data['token'].trim())) {
    return error("انتهت الجلسة، سجل دخول تاني", 401);
  }
  // Google verifies the session and each operation's permissions. Never bypass it.
  try {
    const url = new URL(SCRIPT_URL);
    if (request.method === "GET") {
      for (const [key, value] of Object.entries(data)) url.searchParams.set(key, String(value));
    }
    // Send structured values in the POST body, not as a string in a GET query.
    // A Google 302/303 redirects to the response document; fetch follows as GET.
    // Never retry a mutation: the first request may already have saved the row.
    const response = await send(url, request.method === "POST" ? {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify(data),
      redirect: "follow",
    } : { redirect: "follow" });
    const text = await response.text();
    let payload: unknown;
    try { payload = JSON.parse(text); } catch {
      console.error(`Apps Script returned non-JSON [${response.status}]`);
      return error(`تعذر قراءة رد جوجل (${response.status})؛ تحقق من نشر السكربت وإتاحة الوصول`, 502);
    }
    if (!response.ok) {
      console.error(`Apps Script request failed [${response.status}]`);
      return new Response(JSON.stringify(payload), { status: response.status, headers });
    }
    return new Response(JSON.stringify(payload), { headers });
  } catch {
    console.error("Apps Script connection failed");
    return error("تعذر تأكيد نتيجة الطلب من جوجل؛ حدّث البيانات قبل إعادة الحفظ لتجنب التكرار", 502);
  }
}