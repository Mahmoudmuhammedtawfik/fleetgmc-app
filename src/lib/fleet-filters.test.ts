import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, test } from 'vitest';

const html = readFileSync(new URL('../../public/fleet.html', import.meta.url), 'utf8');
function source(name: string) {
  const fn = html.match(new RegExp(`function ${name}\\([^]*?\\n\\}`));
  if (!fn) throw new Error(`Missing function ${name}`);
  return fn[0];
}

describe('Clear Filter', () => {
  test('needs reset clears both dates, search and status, then restores every record', () => {
    const fields = Object.fromEntries(['needs-from', 'needs-to', 'needs-search', 'needs-filter-hint'].map(id => [id, { value: 'active', textContent: '' }]));
    const tabs = ['الكل', 'urgent'].map(status => ({ dataset: { status }, active: status === 'urgent', classList: { toggle(_name: string, on: boolean) { const tab = tabs.find(t => t.dataset.status === status); if(tab) tab.active = on; } } }));
    const context: Record<string, any> = {
      $: (id: string) => fields[id],
      document: { querySelectorAll: () => tabs },
      needsStatus: 'urgent', needsAll: [{ id: 1 }, { id: 2 }], needsView: [],
      readDateInput: (el: { value: string }) => el.value || null,
      drawNeeds() {},
    };
    runInNewContext(`${source('applyNeedsFilter')}\n${source('resetNeedsFilter')}\nresetNeedsFilter();`, context);
    expect(fields['needs-from']?.value).toBe('');
    expect(fields['needs-to']?.value).toBe('');
    expect(fields['needs-search']?.value).toBe('');
    expect(context['needsStatus']).toBe('الكل');
    expect(tabs.map(t => t.active)).toEqual([true, false]);
    expect(context['needsView']).toEqual([{ id: 1 }, { id: 2 }]);
  });

  test('fleet reset clears dates, search and status and renders the full source', () => {
    const fields = Object.fromEntries(['fleet-from', 'fleet-to', 'fleet-search', 'fleet-filter-hint'].map(id => [id, { value: 'active', textContent: 'active' }]));
    let rendered: unknown;
    const context = {
      $: (id: string) => fields[id], document: { getElementById: (id: string) => fields[id] },
      fleetStatusFilter: 'مفتوحة', moduleResults: { FLEET: { data: [{ id: 1 }, { id: 2 }] } },
      computeFleetSummary: (rows: unknown[]) => ({ total: rows.length }),
      renderFleet: (rows: unknown) => { rendered = rows; },
    };
    runInNewContext(`${source('resetFleetFilter')}\nresetFleetFilter();`, context);
    expect(fields['fleet-from']?.value).toBe('');
    expect(fields['fleet-to']?.value).toBe('');
    expect(fields['fleet-search']?.value).toBe('');
    expect(context.fleetStatusFilter).toBe(null);
    expect(rendered).toEqual([{ id: 1 }, { id: 2 }]);
  });

  test('report reset clears both dates and updates the result count', () => {
    const fields = { 'report-from': { value: '20/10/2026' }, 'report-to': { value: '21/10/2026' } };
    let updates = 0;
    runInNewContext(`${source('resetReportFilter')}\nresetReportFilter();`, {
      $: (id: keyof typeof fields) => fields[id], updateReportCount: () => { updates++; },
    });
    expect(fields['report-from'].value).toBe('');
    expect(fields['report-to'].value).toBe('');
    expect(updates).toBe(1);
  });
});