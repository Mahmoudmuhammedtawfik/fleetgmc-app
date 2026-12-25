import { describe, expect, test } from "vitest";
import { relayFleet } from "./fleet-relay";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

describe("Fleet save transport", () => {
  test("sends Arabic fields as a structured JSON POST, never in the URL", async () => {
    const input = { action: "addRecord", token: "test-session", sheetKey: "LICENSES", values: { "رقم السيارة": "اختبار", "نوع السيارة": "نقل", "تاريخ انتهاء الرخصة": "2026-12-31" } };
    let calls = 0;
    const send = (async (url: URL, init: RequestInit) => {
      calls++;
      expect(url.search).toBe("");
      expect(init.method).toBe("POST");
      expect(JSON.parse(String(init.body))).toEqual(input);
      return Response.json({ success: true, row: 12 });
    }) as typeof fetch;
    const result = await relayFleet(new Request("https://app.test/api/fleet", { method: "POST", body: JSON.stringify(input) }), send);
    expect(await result.json()).toEqual({ success: true, row: 12 });
    expect(calls).toBe(1);
  });

  test("never retries a potentially committed save", async () => {
    let calls = 0;
    const send = (async () => { calls++; throw new Error("lost response"); }) as typeof fetch;
    const result = await relayFleet(new Request("https://app.test/api/fleet", { method: "POST", body: JSON.stringify({ action: "addRecord", token: "test-session" }) }), send);
    expect(result.status).toBe(502);
    expect(calls).toBe(1);
  });
});

const script = readFileSync(new URL("../../public/fleet-apps-script.gs", import.meta.url), "utf8");
function scriptContext(role: string, add: string) {
  const context: Record<string, any> = {
    Utilities: { getUuid: () => "test-session" },
    CacheService: { getScriptCache: () => ({ put() {} }) },
  };
  runInNewContext(script, context);
  context['getSheetSafe'] = () => ({ getDataRange: () => ({ getValues: () => [
    ["Username", "Password", "Name", "Role", "Add_Licenses", "Edit_Licenses", "Delete_Licenses"],
    ["test", "test-password", "Test", role, add, "No", "No"],
  ] }) });
  return context;
}

describe("Supervisors permissions in corrected script", () => {
  test.each(["Admin", "Manager", "Employee"])("%s reads Yes from Add_Licenses without granting edit/delete", role => {
    const ctx = scriptContext(role, "Yes");
    const session = ctx['login']("test", "test-password");
    expect(session.crud.LICENSES.add).toBe(true);
    expect(session.crud.LICENSES.edit).toBe(false);
    expect(session.crud.LICENSES.delete).toBe(false);
  });
  test("Admin cannot add when the sheet says No", () => {
    const ctx = scriptContext("Admin", "No");
    expect(ctx['login']("test", "test-password").crud.LICENSES.add).toBe(false);
  });
  test("legacy GET values are decoded before saving", () => {
    const ctx = scriptContext("Employee", "Yes");
    const values = { "رقم السيارة": "اختبار", "نوع السيارة": "نقل", "تاريخ انتهاء الرخصة": "2026-12-31" };
    let saved: unknown;
    ctx['addRecord'] = (_token: string, _key: string, received: unknown) => { saved = received; return { success: true }; };
    ctx['jsonResponse'] = (data: unknown) => data;
    ctx['handleRequest']({ parameter: { action: "addRecord", token: "test-session", sheetKey: "LICENSES", values: JSON.stringify(values) } });
    expect(saved).toEqual(values);
  });
});