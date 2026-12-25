// ============ الإعدادات العامة ============
const SHEET_ID = '1Ugnrrh8nmshZkCt026IYbnVdkm0GdCtPJ3tmYb9rJ3o';

const SHEET_NAMES = {
  FLEET: 'Fleet Management',
  MAINTENANCE: 'Maintenance Services',
  LICENSES: 'Licenses',
  VIOLATIONS: 'Traffic violations',
  VIOLATIONS_NAQL: 'Traffic Violations for Transportation',
  // لا توجد شيتات تسجيل منفصلة؛ التسجيل يتم داخل شيت المخالفات الأساسي.
  VIOLATIONS_REG: 'Traffic violations',
  VIOLATIONS_NAQL_REG: 'Traffic Violations for Transportation',
  INSURANCE: 'Insurance',
  DRIVERS: 'Drivers',
  SUPERVISORS: 'Supervisors',
  VEHICLES: 'Vehicles',
  MAINTENANCE_NEEDS: 'Maintenance Needs',
  MAINTENANCE_STATUS: 'Maintenance Status'
};


const TOKEN_DURATION_SECONDS = 6 * 60 * 60; // 6 ساعات

// أسماء الأقسام اللي بنسمح فيها بالإضافة/التعديل/الحذف من الموقع
const CRUD_MODULES = ['MAINTENANCE', 'MAINTENANCE_NEEDS', 'LICENSES', 'VIOLATIONS', 'VIOLATIONS_NAQL', 'VIOLATIONS_REG', 'VIOLATIONS_NAQL_REG', 'INSURANCE'];


// إعدادات كل قسم: أعمدة إجبارية + أعمدة محسوبة تلقائيًا (متتلمسش من الموقع)
const CRUD_CONFIG = {
  MAINTENANCE: {
    sheetName: SHEET_NAMES.MAINTENANCE,
    requiredColumns: ['التاريخ', 'رقم السيارة', 'نوع الصيانة'],
    computedColumns: ['اجمالي قطع الغيار', 'اجمالي التكلفة', 'م']
  },
  MAINTENANCE_NEEDS: {
    sheetName: SHEET_NAMES.MAINTENANCE_NEEDS,
    requiredColumns: ['رقم السيارة', 'نوع الاحتياج', 'قطع الغيار / المطلوب'],
    computedColumns: ['الاجمالي', 'م']
  },
  LICENSES: {
    sheetName: SHEET_NAMES.LICENSES,
    requiredColumns: ['رقم السيارة', 'نوع السيارة', 'تاريخ انتهاء الرخصة'],
    computedColumns: ['م', 'الفرق']
  },
  VIOLATIONS: {
    sheetName: SHEET_NAMES.VIOLATIONS,
    requiredColumns: ['لوحة السيارة', 'الاسم', 'الكود الوظيفي', 'عدد المخالفات', 'قيمة المخالفات الحالية'],
    computedColumns: ['م', 'الاجمالي']
  },
  VIOLATIONS_NAQL: {
    sheetName: SHEET_NAMES.VIOLATIONS_NAQL,
    requiredColumns: ['لوحة السيارة', 'الاسم', 'الكود الوظيفي', 'عدد المخالفات', 'قيمة المخالفات الحالية'],
    computedColumns: ['م', 'الاجمالي']
  },
  VIOLATIONS_REG: {
    sheetName: SHEET_NAMES.VIOLATIONS_REG,
    requiredColumns: ['لوحة السيارة', 'الاسم', 'الكود الوظيفي', 'عدد المخالفات', 'قيمة المخالفات الحالية'],
    computedColumns: ['م', 'الاجمالي']
  },
  VIOLATIONS_NAQL_REG: {
    sheetName: SHEET_NAMES.VIOLATIONS_NAQL_REG,
    requiredColumns: ['لوحة السيارة', 'الاسم', 'الكود الوظيفي', 'عدد المخالفات', 'قيمة المخالفات الحالية'],
    computedColumns: ['م', 'الاجمالي']
  },

  INSURANCE: {
    sheetName: SHEET_NAMES.INSURANCE,
    requiredColumns: [],
    computedColumns: ['م']
  }
};

// ============ أدوات: المنطقة الزمنية + أسماء الصلاحيات ============
const MODULE_ALIASES = {
  fleetmanagement:'FLEET', fleet:'FLEET',
  maintenanceservices:'MAINTENANCE', maintenance:'MAINTENANCE',
  maintenanceneeds:'MAINTENANCE_NEEDS',
  licenses:'LICENSES', violations:'VIOLATIONS', trafficviolations:'VIOLATIONS', insurance:'INSURANCE',
  trafficviolationsfortransportation:'VIOLATIONS_NAQL', violationsfortransportation:'VIOLATIONS_NAQL', transportviolations:'VIOLATIONS_NAQL'
};

function moduleFromLabel_(label) {
  return MODULE_ALIASES[String(label || '').toLowerCase().replace(/[^a-z]/g, '')] || null;
}
// التواريخ تتحول لنص بتوقيت الشيت (القاهرة) عشان ما يحصلش فرق يوم بسبب UTC
function cellOut_(v, tz) {
  if (v instanceof Date && !isNaN(v)) {
    const t = Utilities.formatDate(v, tz, 'HH:mm:ss');
    return Utilities.formatDate(v, tz, t === '00:00:00' ? 'yyyy-MM-dd' : 'yyyy-MM-dd HH:mm:ss');
  }
  return v;
}
function toSheetDate_(h, value) {
  if (!value || !/^(التاريخ|تاريخ .+)$/.test(String(h).trim())) return value;
  const s = String(value).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) { m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if (m) m = [m[0], m[3], m[2], m[1]]; }
  if (!m) return value;
  const iso = m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  return Utilities.parseDate(iso, SpreadsheetApp.openById(SHEET_ID).getSpreadsheetTimeZone(), 'yyyy-MM-dd');
}

// ============ نقطة الدخول الرئيسية ============
function doGet(e) {
  return handleRequest(e);
}

function doPost(e) {
  return handleRequest(e);
}

function handleRequest(e) {
  let params = {};

  try {
    if (e.postData && e.postData.contents) {
      params = JSON.parse(e.postData.contents);
    } else {
      params = e && e.parameter ? e.parameter : {};
      if (params.payload) params = JSON.parse(params.payload);
    }
    if (typeof params.values === 'string') params.values = JSON.parse(params.values);
    if (params.values != null && (typeof params.values !== 'object' || Array.isArray(params.values))) {
      return jsonResponse({ success: false, error: 'بيانات السجل غير صحيحة' });
    }
    const action = params.action;

    let result;

    switch (action) {
      case 'login':
        result = login(params.username, params.password);
        break;
      case 'getLicenses':
        result = getLicenses(params.token);
        break;
      case 'getFleet':
        result = getFleet(params.token);
        break;
      case 'getMaintenance':
        result = getMaintenance(params.token);
        break;
      case 'getMaintenanceNeeds':
        result = getMaintenanceNeeds(params.token);
        break;
      case 'getReferenceData':
        result = getReferenceData(params.token);
        break;
      case 'getViolations':
        result = getViolations(params.token);
        break;
      case 'getViolationsNaql':
        result = getViolationsNaql(params.token);
        break;
      case 'getViolationsReg':
        result = getViolationsReg(params.token);
        break;
      case 'getViolationsNaqlReg':
        result = getViolationsNaqlReg(params.token);
        break;
      case 'getSetupInfo':
        result = getSetupInfo(params.token);
        break;

      case 'getInsurance':
        result = getInsurance(params.token);
        break;
      case 'addRecord':
        result = addRecord(params.token, params.sheetKey, params.values);
        break;
      case 'updateRecord':
        result = updateRecord(params.token, params.sheetKey, params.row, params.values);
        break;
      case 'deleteRecord':
        result = deleteRecord(params.token, params.sheetKey, params.row);
        break;
      default:
        result = { success: false, error: 'Unknown action' };
    }

    return jsonResponse(result);

  } catch (err) {
    return jsonResponse({ success: false, error: err.message });
  }
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// ============ دالة بحث ذكية عن الشيت الصحيح ============
function getSheetSafe(name) {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  const all = ss.getSheets();

  let sheet = ss.getSheetByName(name);
  if (sheet) return sheet;

  const trimmedTarget = name.trim().toLowerCase();
  let found = all.find(s => s.getName().trim().toLowerCase() === trimmedTarget);
  if (found) return found;

  found = all.find(s =>
    s.getName().toLowerCase().indexOf(trimmedTarget) !== -1 ||
    trimmedTarget.indexOf(s.getName().toLowerCase()) !== -1
  );
  if (found) return found;

  // ملفات Google Sheet الحالية لا تحتوي على شيتات تسجيل منفصلة.
  // في هذه الحالة تسجل صفحات التسجيل داخل شيت المخالفات الأساسي نفسه.
  const registrationFallbacks = {
    [SHEET_NAMES.VIOLATIONS_REG]: SHEET_NAMES.VIOLATIONS,
    [SHEET_NAMES.VIOLATIONS_NAQL_REG]: SHEET_NAMES.VIOLATIONS_NAQL
  };
  const fallbackName = registrationFallbacks[name];
  if (fallbackName) {
    const fallback = ss.getSheetByName(fallbackName);
    if (fallback) return fallback;
  }

  const available = all.map(s => s.getName()).join(' | ');
  throw new Error('لم يتم العثور على شيت باسم "' + name + '". الشيتات الموجودة فعليًا: ' + available);
}

// ============ أداة مساعدة: تحويل شيت لمصفوفة objects (مع رقم الصف الحقيقي) ============
function sheetToObjects(sheetName) {
  const sheet = getSheetSafe(sheetName);
  const tz = sheet.getParent().getSpreadsheetTimeZone();
  const data = sheet.getDataRange().getValues();
  const headers = data[0];
  const cleanHeaders = headers.map(h => String(h == null ? '' : h).replace(/\uFEFF/g, '').trim());
  const result = [];

  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    // الصف الفاضي = مفيهوش أي قيمة غير عمود "م" (الترقيم الجاهز)
    const hasData = row.some((cell, idx) => cleanHeaders[idx] !== 'م' && cell !== '' && cell !== null);
    if (!hasData) continue;
    const obj = {};
    cleanHeaders.forEach((header, idx) => {
      if (header) obj[header] = cellOut_(row[idx], tz);
    });
    obj._row = i + 1; // رقم الصف الحقيقي في الشيت (الهيدر = 1)
    result.push(obj);
  }
  return result;
}

// ============ قراءة الصلاحيات بشكل مرن ============
function isPermissionEnabled(value) {
  if (value === true) return true;
  const v = String(value == null ? '' : value).trim().toLowerCase();
  return ['true', 'yes', '1', 'نعم', 'صح'].indexOf(v) !== -1;
}

// ============ تسجيل الدخول ============
function login(username, password) {
  if (!username || !password) {
    return { success: false, error: 'اكتب اسم المستخدم والباسورد' };
  }

  const sheet = getSheetSafe(SHEET_NAMES.SUPERVISORS);
  const data = sheet.getDataRange().getValues();
  if (!data.length) return { success: false, error: 'شيت المستخدمين فاضي' };

  const headers = data[0];
  const usernameCol = headers.indexOf('Username');
  const passwordCol = headers.indexOf('Password');
  const nameCol = headers.indexOf('Name');
  const roleCol = headers.indexOf('Role');

  if (usernameCol < 0 || passwordCol < 0) {
    return { success: false, error: 'أعمدة Username و Password غير موجودة في شيت Supervisors' };
  }

  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    if (String(row[usernameCol]).trim() === String(username).trim() &&
        String(row[passwordCol]).trim() === String(password).trim()) {

      const role = String(roleCol >= 0 ? row[roleCol] : 'Employee').trim() || 'Employee';
      const permissions = {};
      const crud = {};

      CRUD_MODULES.forEach(key => { crud[key] = { add: false, edit: false, delete: false }; });

      if (role === 'Admin' || role === 'Manager') {
        // عرض الأقسام للمدير؛ صلاحيات الكتابة تُقرأ من Supervisors لكل الأدوار.
        Object.keys(SHEET_NAMES).forEach(key => {
          if (key !== 'SUPERVISORS' && key !== 'DRIVERS' && key !== 'VEHICLES') permissions[key] = true;
        });
      }
      {
        // أعمدة الصلاحيات: View_/Add_/Edit_/Delete_ + اسم الشيت (Fleet Management / Maintenance Services / Maintenance Needs ...)
        headers.forEach((header, idx) => {
          const m = String(header == null ? '' : header).trim().match(/^(view|add|edit|delete)[_\s]+(.+)$/i);
          if (!m) return;
          let key = moduleFromLabel_(m[2]);
          if (!key) return;
          const on = isPermissionEnabled(row[idx]);
          const act = m[1].toLowerCase();
          if (act === 'view') {
            if (role !== 'Admin' && role !== 'Manager') permissions[key] = on;
          } else {
            // أعمدة الكتابة لقسم المخالفات تتحكم كذلك في شيتات التسجيل المرتبطة بيها.
            if (crud[key]) crud[key][act] = on;
            if (key === 'VIOLATIONS' && crud['VIOLATIONS_REG']) crud['VIOLATIONS_REG'][act] = on;
            if (key === 'VIOLATIONS_NAQL' && crud['VIOLATIONS_NAQL_REG']) crud['VIOLATIONS_NAQL_REG'][act] = on;
          }
        });

        if (permissions.MAINTENANCE_NEEDS === undefined) permissions.MAINTENANCE_NEEDS = !!permissions.MAINTENANCE;
        // لو مفيش عمود View خاص بمخالفات النقل، بنعيد استخدام صلاحية المخالفات العامة.
        if (permissions.VIOLATIONS_NAQL === undefined) permissions.VIOLATIONS_NAQL = !!permissions.VIOLATIONS;

      }

      const token = Utilities.getUuid();
      const cache = CacheService.getScriptCache();
      const sessionData = {
        username: String(username).trim(),
        name: nameCol >= 0 ? row[nameCol] : username,
        role: role,
        permissions: permissions,
        crud: crud
      };

      cache.put(token, JSON.stringify(sessionData), TOKEN_DURATION_SECONDS);

      return {
        success: true,
        token: token,
        name: sessionData.name,
        role: role,
        permissions: permissions,
        crud: crud
      };
    }
  }

  return { success: false, error: 'اسم المستخدم أو الباسورد غلط' };
}

// ============ التحقق من التوكن والصلاحية ============
function checkSession(token) {
  if (!token) return null;
  const cache = CacheService.getScriptCache();
  const sessionJson = cache.get(token);
  if (!sessionJson) return null;
  return JSON.parse(sessionJson);
}

function hasPermission(session, moduleKey) {
  if (!session) return false;
  if (session.role === 'Admin' || session.role === 'Manager') return true;
  const aliases = {
    VIOLATIONS_REG: 'VIOLATIONS',
    VIOLATIONS_NAQL_REG: 'VIOLATIONS_NAQL'
  };
  const baseKey = aliases[moduleKey] || moduleKey;
  return session.permissions && (session.permissions[moduleKey] === true || session.permissions[baseKey] === true);
}

function hasCrudPermission(session, moduleKey, action) {
  // احترام صلاحيات Supervisors لكل الأدوار دون منح صلاحيات تلقائية.
  return !!(session && session.crud && session.crud[moduleKey] && session.crud[moduleKey][action]);
}

// ============ Licenses ============
function getLicenses(token) {
  const session = checkSession(token);
  if (!session) return { success: false, error: 'انتهت الجلسة، سجل دخول تاني' };
  if (!hasPermission(session, 'LICENSES')) return { success: false, error: 'مفيش صلاحية تشوف الرخص' };

  const rows = sheetToObjects(SHEET_NAMES.LICENSES);

  const summary = {
    total: rows.length,
    expired: rows.filter(r => typeof r['الفرق'] === 'number' && r['الفرق'] < 0).length,
    expiringSoon: rows.filter(r => typeof r['الفرق'] === 'number' && r['الفرق'] >= 0 && r['الفرق'] <= 30).length,
    ok: rows.filter(r => typeof r['الفرق'] === 'number' && r['الفرق'] > 30).length
  };

  return { success: true, data: rows, summary: summary };
}

// ============ Fleet Management ============
function getFleet(token) {
  const session = checkSession(token);
  if (!session) return { success: false, error: 'انتهت الجلسة، سجل دخول تاني' };
  if (!hasPermission(session, 'FLEET')) return { success: false, error: 'مفيش صلاحية تشوف بيانات المأموريات' };

  const rows = sheetToObjects(SHEET_NAMES.FLEET);

  const summary = {
    total: rows.length,
    open: rows.filter(r => String(r['الحالة']).trim() === 'مفتوحة').length,
    closed: rows.filter(r => String(r['الحالة']).trim() === 'مغلقة').length,
    totalDistance: rows.reduce((sum, r) => sum + (typeof r['المسافة'] === 'number' ? r['المسافة'] : 0), 0)
  };

  return { success: true, data: rows, summary: summary };
}

// ============ Maintenance Services ============
function normalizeHeaderKey(value) {
  return String(value == null ? '' : value)
    .replace(/\uFEFF/g, '')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/[\s_\-\/]+/g, '')
    .trim()
    .toLowerCase();
}

function getObjectValueByHeader(row, candidates) {
  const keys = Object.keys(row || {});
  const wanted = candidates.map(normalizeHeaderKey);
  for (let i = 0; i < keys.length; i++) {
    if (wanted.indexOf(normalizeHeaderKey(keys[i])) !== -1) return row[keys[i]];
  }
  return '';
}

function canonicalMaintenanceStatus(value) {
  const raw = String(value == null ? '' : value).trim();
  const key = normalizeHeaderKey(raw);
  if (!key) return '';
  if (['تمتالصيانة', 'تم'].indexOf(key) !== -1) return 'تمت الصيانة';
  if (['تحتالتنفيذ', 'تحتالصيانة', 'جاريالتنفيذ', 'قيدالتنفيذ'].indexOf(key) !== -1) return 'تحت التنفيذ';
  if (['مؤجل', 'مؤجله', 'مؤجلة'].indexOf(key) !== -1) return 'مؤجل';
  return raw;
}

function getMaintenance(token) {
  const session = checkSession(token);
  if (!session) return { success: false, error: 'انتهت الجلسة، سجل دخول تاني' };
  if (!hasPermission(session, 'MAINTENANCE')) return { success: false, error: 'مفيش صلاحية تشوف بيانات الصيانة' };

  const rows = sheetToObjects(SHEET_NAMES.MAINTENANCE);
  const statusRows = { 'تمت الصيانة': 0, 'تحت التنفيذ': 0, 'مؤجل': 0 };
  const uniqueVehicles = Object.create(null);
  let totalCost = 0;

  rows.forEach(r => {
    // الاعتماد على عنوان العمود بعد تطبيعه، حتى لو كان به مسافات أو همزة مختلفة.
    totalCost += toNumber(getObjectValueByHeader(r, ['اجمالي التكلفة', 'إجمالي التكلفة', 'إجمالي التكلفه', 'الاجمالي']));

    const vehicleRaw = getObjectValueByHeader(r, ['رقم السيارة', 'رقم السياره', 'لوحة السيارة', 'لوحة السيارة']);
    const vehicleKey = String(vehicleRaw == null ? '' : vehicleRaw).trim().replace(/\s+/g, '').toUpperCase();
    if (vehicleKey) uniqueVehicles[vehicleKey] = true;

    const status = canonicalMaintenanceStatus(getObjectValueByHeader(r, ['حالة الصيانة', 'حاله الصيانة', 'الحالة']));
    if (status) statusRows[status] = (statusRows[status] || 0) + 1;
  });

  return {
    success: true,
    data: rows,
    summary: {
      total: rows.length,
      totalVehicles: Object.keys(uniqueVehicles).length,
      totalEstimatedCost: totalCost,
      done: statusRows['تمت الصيانة'] || 0,
      inProgress: statusRows['تحت التنفيذ'] || 0,
      notDone: statusRows['مؤجل'] || 0,
      statusCounts: statusRows
    }
  };
}

// ============ Maintenance Needs ============
function needsStatusKind_(s) {
  const v = String(s || '').trim();
  if (/تم|منفذ|مكتمل/.test(v)) return 'done';
  if (/تحت|جاري|قيد/.test(v)) return 'progress';
  if (/عاجل/.test(v)) return 'urgent';
  return 'other';
}
function getMaintenanceNeeds(token) {
  const session = checkSession(token);
  if (!session) return { success: false, error: 'انتهت الجلسة، سجل دخول تاني' };
  if (!hasPermission(session, 'MAINTENANCE_NEEDS')) return { success: false, error: 'مفيش صلاحية تشوف احتياجات الصيانة' };
  const rows = sheetToObjects(SHEET_NAMES.MAINTENANCE_NEEDS);
  let totalValue = 0, urgent = 0, done = 0, progress = 0, unpriced = 0;
  const vehicles = {}, byStatus = {};
  rows.forEach(r => {
    const v = toNumber(r['الاجمالي']);
    totalValue += v;
    const st = String(r['الحالة'] || '').trim() || 'غير محدد';
    byStatus[st] = (byStatus[st] || 0) + 1;
    const k = needsStatusKind_(st);
    if (k === 'done') done++; else if (k === 'progress') progress++; else if (k === 'urgent') urgent++;
    if (v === 0 && String(r['قطع الغيار / المطلوب'] || '').replace(/[-\s]/g, '')) unpriced++;
    const plate = String(r['رقم السيارة'] || '').trim();
    if (plate) vehicles[plate] = true;
  });
  return { success: true, data: rows, summary: {
    total: rows.length, totalValue: totalValue, urgent: urgent, done: done, inProgress: progress,
    pending: rows.length - done, unpriced: unpriced, vehicles: Object.keys(vehicles).length, byStatus: byStatus
  } };
}

// ============ قوائم الاختيار (Dropdown / autocomplete) ============
function getReferenceData(token) {
  const session = checkSession(token);
  if (!session) return { success: false, error: 'انتهت الجلسة، سجل دخول تاني' };
  const cache = CacheService.getScriptCache();
  const cacheKey = 'fleetgmc_reference_data_v4';
  const cached = cache.get(cacheKey);
  if (cached) return { success: true, data: JSON.parse(cached) };

  const drivers = sheetToObjects(SHEET_NAMES.DRIVERS).map(r => ({
    code: String(r['كود السائق'] == null ? '' : r['كود السائق']).trim(),
    name: String(r['اسم السائق'] == null ? '' : r['اسم السائق']).trim()
  })).filter(r => r.name);
  const vehicles = sheetToObjects(SHEET_NAMES.VEHICLES).map(r =>
    String(r['رقم السيارة'] == null ? '' : r['رقم السيارة']).trim()
  ).filter(Boolean);

  let maintenanceTypes = [];
  let maintenanceStatuses = [];
  let needsStatuses = [];
  try {
    const statusRows = sheetToObjects(SHEET_NAMES.MAINTENANCE_STATUS);
    const headers = Object.keys(statusRows[0] || {});
    const typeHeader = headers.find(h => /نوع\s*الصيانة/.test(h)) || headers.find(h => /نوع/.test(h));
    const statusHeader = headers.find(h => /حالة\s*الصيانة/.test(h)) || headers.find(h => /حالة/.test(h));
    if (typeHeader) maintenanceTypes = statusRows.map(r => String(r[typeHeader] || '').trim()).filter(Boolean);
    if (statusHeader) maintenanceStatuses = statusRows.map(r => String(r[statusHeader] || '').trim()).filter(Boolean);
    if (!typeHeader && headers[0]) maintenanceTypes = statusRows.map(r => String(r[headers[0]] || '').trim()).filter(Boolean);
    if (!statusHeader && headers[1]) maintenanceStatuses = statusRows.map(r => String(r[headers[1]] || '').trim()).filter(Boolean);
    const needsHeader = headers.find(h => h === 'الحالة');
    if (needsHeader) needsStatuses = statusRows.map(r => String(r[needsHeader] || '').trim()).filter(Boolean);
  } catch (e) {
    // يبقى القسم قابل للاستخدام حتى لو لم يتم إعداد شيت القوائم بعد.
  }
  const data = {
    drivers: drivers,
    vehicles: Array.from(new Set(vehicles)),
    maintenanceTypes: Array.from(new Set(maintenanceTypes)),
    maintenanceStatuses: Array.from(new Set(maintenanceStatuses)),
    needsStatuses: Array.from(new Set(needsStatuses))
  };
  cache.put(cacheKey, JSON.stringify(data), 600);
  return { success: true, data: data };
}

function toNumber(value) {
  if (typeof value === 'number') return isFinite(value) ? value : 0;
  const normalized = String(value == null ? '' : value)
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٬,،]/g, '')
    .replace(/جنيه|ج\.م|EGP/gi, '')
    .trim();
  const n = Number(normalized);
  return isFinite(n) ? n : 0;
}

// ============ Traffic Violations ============
function violationNumber_(row, names) {
  for (let i = 0; i < names.length; i++) {
    const value = getObjectValueByHeader(row, [names[i]]);
    if (value !== '' && value !== null && value !== undefined) return toNumber(value);
  }
  return 0;
}

function getViolationsBySheet_(token, moduleKey, sheetName, label) {
  const session = checkSession(token);
  if (!session) return { success: false, error: 'انتهت الجلسة، سجل دخول تاني' };
  if (!hasPermission(session, moduleKey)) return { success: false, error: 'مفيش صلاحية تشوف ' + label };
  const rows = sheetToObjects(sheetName);
  const summary = {
    total: rows.length,
    totalViolationsCount: rows.reduce((sum, r) => sum + violationNumber_(r, ['عدد المخالفات','اجمالي المخالفات','إجمالي المخالفات']), 0),
    totalAdministrativeExpenses: rows.reduce((sum, r) => sum + violationNumber_(r, ['قيمة مصروفات ادارية','قيمة مصروفات إدارية','قيمة المصروفات الإدارية']), 0),
    totalDeductedValue: rows.reduce((sum, r) => sum + violationNumber_(r, ['قيمه المخالفات المخصومة','قيمة المخالفات المخصومة','قيمة المخالفات المخصومه']), 0),
    totalCurrentValue: rows.reduce((sum, r) => sum + violationNumber_(r, ['قيمة المخالفات الحالية','قيمة المخالفات الحاليه']), 0),
    totalViolationsValue: rows.reduce((sum, r) => sum + violationNumber_(r, ['الاجمالي','الإجمالي']), 0)
  };
  const headers = rows.length ? Object.keys(rows[0]).filter(h => h !== '_row') : [];
  return { success: true, data: rows, headers: headers, summary: summary };
}

function getViolations(token) {
  return getViolationsBySheet_(token, 'VIOLATIONS', SHEET_NAMES.VIOLATIONS, 'بيانات مخالفات الملاكي');
}
function getViolationsNaql(token) {
  return getViolationsBySheet_(token, 'VIOLATIONS_NAQL', SHEET_NAMES.VIOLATIONS_NAQL, 'بيانات مخالفات النقل');
}
function getViolationsReg(token) {
  return getViolationsBySheet_(token, 'VIOLATIONS_REG', SHEET_NAMES.VIOLATIONS, 'تسجيلات مخالفات الملاكي');
}

function getViolationsNaqlReg(token) {
  return getViolationsBySheet_(token, 'VIOLATIONS_NAQL_REG', SHEET_NAMES.VIOLATIONS_NAQL, 'تسجيلات مخالفات النقل');
}

// ============ Insurance ============
function getInsurance(token) {
  const session = checkSession(token);
  if (!session) return { success: false, error: 'انتهت الجلسة، سجل دخول تاني' };
  if (!hasPermission(session, 'INSURANCE')) return { success: false, error: 'مفيش صلاحية تشوف بيانات التأمينات' };

  const sheet = getSheetSafe(SHEET_NAMES.INSURANCE);
  const data = sheet.getDataRange().getValues();
  const headers = data.length ? data[0].filter(h => h !== '' && h !== null) : [];
  const rows = sheetToObjects(SHEET_NAMES.INSURANCE);

  return {
    success: true,
    data: rows,
    headers: headers,
    summary: { total: rows.length }
  };
}

// ============ إضافة سجل جديد ============
function addRecord(token, sheetKey, values) {
  const session = checkSession(token);
  if (!session) return { success: false, error: 'انتهت الجلسة، سجل دخول تاني' };
  if (!hasCrudPermission(session, sheetKey, 'add')) return { success: false, error: 'مفيش صلاحية للإضافة في القسم ده' };

  const config = CRUD_CONFIG[sheetKey];
  if (!config) return { success: false, error: 'قسم غير معروف' };
  values = values || {};

  for (let i = 0; i < config.requiredColumns.length; i++) {
    const col = config.requiredColumns[i];
    const v = values[col];
    if (v === undefined || v === null || String(v).trim() === '') {
      return { success: false, error: 'الحقل "' + col + '" مطلوب ولازم تملاه' };
    }
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = getSheetSafe(config.sheetName);
    const lastCol = sheet.getLastColumn();
    if (lastCol < 1) return { success: false, error: 'الشيت مفيهوش عناوين أعمدة' };
    const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
    const oldLastRow = sheet.getLastRow();
    const newRowNum = Math.max(2, oldLastRow + 1);
    if (newRowNum > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 1);
    const sequenceCol = headers.indexOf('م');
    let sequence = '';
    if (sequenceCol >= 0) {
      const existing = oldLastRow >= 2 ? sheet.getRange(2, sequenceCol + 1, oldLastRow - 1, 1).getValues() : [];
      sequence = existing.reduce((max, r) => Math.max(max, toNumber(r[0])), 0) + 1;
    }

    const rowArray = headers.map(h => {
      if (h === 'م') return sequence;
      if (config.computedColumns.indexOf(h) !== -1) return '';
      let value = values[h] !== undefined ? values[h] : '';
      value = toSheetDate_(h, value);
      return value;
    });

    sheet.getRange(newRowNum, 1, 1, rowArray.length).setValues([rowArray]);

    // نسخ معادلات الأعمدة المحسوبة من الصف السابق حتى تظل معادلات الشيت فعالة.
    if (oldLastRow >= 2) {
      headers.forEach((h, idx) => {
        if (config.computedColumns.indexOf(h) !== -1) {
          sheet.getRange(oldLastRow, idx + 1).copyTo(sheet.getRange(newRowNum, idx + 1), { formulaOnly: true });
        }
      });
    }
    SpreadsheetApp.flush();
    return { success: true, row: newRowNum, sequence: sequence };
  } finally {
    lock.releaseLock();
  }
}

// ============ تعديل سجل موجود ============
function updateRecord(token, sheetKey, rowNum, values) {
  const session = checkSession(token);
  if (!session) return { success: false, error: 'انتهت الجلسة، سجل دخول تاني' };
  if (!hasCrudPermission(session, sheetKey, 'edit')) return { success: false, error: 'مفيش صلاحية للتعديل في القسم ده' };

  const config = CRUD_CONFIG[sheetKey];
  if (!config) return { success: false, error: 'قسم غير معروف' };
  values = values || {};
  rowNum = parseInt(rowNum, 10);
  const sheet = getSheetSafe(config.sheetName);
  if (!rowNum || rowNum < 2 || rowNum > sheet.getLastRow()) return { success: false, error: 'رقم الصف غير صحيح' };

  for (let i = 0; i < config.requiredColumns.length; i++) {
    const col = config.requiredColumns[i];
    const v = values[col];
    if (v === undefined || v === null || String(v).trim() === '') return { success: false, error: 'الحقل "' + col + '" مطلوب ولازم تملاه' };
  }

  const lastCol = sheet.getLastColumn();
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  headers.forEach((h, idx) => {
    if (!h || h === 'م' || config.computedColumns.indexOf(h) !== -1) return;
    if (values[h] !== undefined) {
      let value = values[h];
      value = toSheetDate_(h, value);
      sheet.getRange(rowNum, idx + 1).setValue(value);
    }
  });
  SpreadsheetApp.flush();
  return { success: true };
}

// ============ حذف سجل ============
function deleteRecord(token, sheetKey, rowNum) {
  const session = checkSession(token);
  if (!session) return { success: false, error: 'انتهت الجلسة، سجل دخول تاني' };
  if (!hasCrudPermission(session, sheetKey, 'delete')) return { success: false, error: 'مفيش صلاحية للحذف في القسم ده' };

  const config = CRUD_CONFIG[sheetKey];
  if (!config) return { success: false, error: 'قسم غير معروف' };

  rowNum = parseInt(rowNum, 10);
  const sheet = getSheetSafe(config.sheetName);
  if (!rowNum || rowNum < 2 || rowNum > sheet.getLastRow()) {
    return { success: false, error: 'رقم الصف غير صحيح' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { sheet.deleteRow(rowNum); } finally { lock.releaseLock(); }
  return { success: true };
}

// ============ دالة تشخيصية: عرض كل أسماء الشيتات الموجودة فعليًا ============
function listSheets(){
  const names = SpreadsheetApp.openById(SHEET_ID).getSheets().map(s => s.getName());
  Logger.log(names.join(' | '));
}
