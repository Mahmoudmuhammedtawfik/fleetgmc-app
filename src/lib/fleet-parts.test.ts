import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, test } from 'vitest';

const html = readFileSync(new URL('../../public/fleet.html', import.meta.url), 'utf8');
function source(name: string) {
  const fn = html.match(new RegExp(`function ${name}\\([^]*?\\n\\}`));
  if (!fn) throw new Error(`Missing function ${name}`);
  return fn[0];
}

describe('Multi-part maintenance needs registration', () => {
  test('each spare part becomes its own row with the car and request data repeated', () => {
    const common = { 'رقم السيارة': '5432', 'نوع الاحتياج': 'قطع غيار', 'تاريخ الطلب': '2026-10-22', 'الحالة': 'جديدة' };
    const parts = [
      { name: 'فلتر زيت', qty: 2, price: 150 },
      { name: 'فحمات بريكات', qty: 1, price: 400 },
    ];
    const context: Record<string, unknown> = {};
    runInNewContext(`${source('partsToRecords')}\nthis.__out = partsToRecords(${JSON.stringify(common)}, ${JSON.stringify(parts)});`, context);
    const records = (context as { __out: Record<string, unknown>[] }).__out;
    expect(records).toHaveLength(2);
    // رقم السيارة وبيانات الطلب متكررة في كل صف زي نظام الشيت.
    for (const record of records) {
      expect(record['رقم السيارة']).toBe('5432');
      expect(record['نوع الاحتياج']).toBe('قطع غيار');
      expect(record['تاريخ الطلب']).toBe('2026-10-22');
      expect(record['الحالة']).toBe('جديدة');
    }
    const [first, second] = records;
    expect(first!['قطع الغيار / المطلوب']).toBe('فلتر زيت');
    expect(first!['الكمية']).toBe(2);
    expect(first!['سعر الوحدة']).toBe(150);
    expect(second!['قطع الغيار / المطلوب']).toBe('فحمات بريكات');
    expect(second!['الكمية']).toBe(1);
    expect(second!['سعر الوحدة']).toBe(400);
  });

  test('a part without quantity or price leaves those columns empty for the sheet formulas', () => {
    const context: Record<string, unknown> = {};
    runInNewContext(`${source('partsToRecords')}\nthis.__out = partsToRecords({ 'رقم السيارة': '1' }, [{ name: 'زيت فرامل', qty: '', price: '' }]);`, context);
    const records = (context as { __out: Record<string, unknown>[] }).__out;
    expect(records).toHaveLength(1);
    expect(records[0]).not.toHaveProperty('الكمية');
    expect(records[0]).not.toHaveProperty('سعر الوحدة');
  });

  test('maintenance registration writes each part under the قطعة الغيار column', () => {
    const common = { 'رقم السيارة': '77', 'نوع الصيانة': 'صيانة دورية', 'اجرة الصيانة': 100 };
    const parts = [{ name: 'فلتر هواء', qty: 1, price: 90 }];
    const context: Record<string, unknown> = {};
    runInNewContext(`${source('partsToRecords')}\nthis.__out = partsToRecords(${JSON.stringify(common)}, ${JSON.stringify(parts)}, 'قطعة الغيار');`, context);
    const records = (context as { __out: Record<string, unknown>[] }).__out;
    expect(records).toHaveLength(1);
    expect(records[0]!['قطعة الغيار']).toBe('فلتر هواء');
    expect(records[0]!['رقم السيارة']).toBe('77');
    expect(records[0]!['اجرة الصيانة']).toBe(100);
  });

});
