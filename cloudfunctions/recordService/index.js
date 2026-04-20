const cloud = require('wx-server-sdk');
const https = require('https');
const { URL } = require('url');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const _ = db.command;

const COLLECTION_RECORDS = 'records';
const COLLECTION_MEMOS = 'memos';
const COLLECTION_LOGS = 'operation_logs';
const COLLECTION_BACKUPS = 'backups';

const VALID_SCENES = ['结婚', '生子', '乔迁', '寿宴', '丧事吊唁', '升学', '生日', '其他'];
const VALID_TYPES = ['income', 'expense'];
const VALID_MEMO_REPEATS = ['none', 'daily', 'weekly', 'monthly', 'yearly'];
const MAX_NAME_LENGTH = 50;
const MAX_REMARK_LENGTH = 200;
const MAX_AMOUNT = 10000000;
const MAX_BATCH_SIZE = 100;
const MAX_BACKUP_AGE_DAYS = 30;
const MAX_BACKUPS_PER_USER = 5;

function getBeijingDate() {
  const utc = new Date();
  const beijing = new Date(utc.getTime() + 8 * 60 * 60 * 1000);
  const year = beijing.getUTCFullYear();
  const month = `${beijing.getUTCMonth() + 1}`.padStart(2, '0');
  const day = `${beijing.getUTCDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDate(date) {
  return getBeijingDate();
}

function getBeijingYearMonth() {
  const utc = new Date();
  const beijing = new Date(utc.getTime() + 8 * 60 * 60 * 1000);
  return {
    year: beijing.getUTCFullYear(),
    month: beijing.getUTCMonth() + 1
  };
}

function formatAmount(value) {
  const normalized = normalizeAmount(value);
  const fixedAmount = normalized.toFixed(2);
  const [integerPart, decimalPart] = fixedAmount.split('.');
  const formattedInteger = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${formattedInteger}.${decimalPart}`;
}

function trimTrailingZero(value) {
  return String(value).replace(/\.?0+$/, '');
}

function formatCompactAmount(value) {
  const normalized = Math.abs(normalizeAmount(value));

  if (normalized >= 100000000) {
    return `${trimTrailingZero((normalized / 100000000).toFixed(2))}亿`;
  }

  if (normalized >= 10000) {
    return `${trimTrailingZero((normalized / 10000).toFixed(2))}万`;
  }

  return formatAmount(normalized);
}

function normalizeAmount(amount) {
  return Number(Number(amount || 0).toFixed(2));
}

function belongsToUser(record, openid) {
  return !!record && (record.openid === openid || record._openid === openid);
}

function normalizeOutputRecord(record = {}) {
  const { _id, _openid, ...rest } = record;
  return {
    id: _id,
    ...rest,
    amount: normalizeAmount(rest.amount)
  };
}

function normalizeOutputMemo(memo = {}) {
  const { _id, _openid, ...rest } = memo;
  return {
    id: _id,
    ...rest
  };
}

function validateRecordInput(record = {}) {
  const errors = [];

  const name = String(record.name || '').trim();
  if (!name) {
    errors.push('姓名不能为空');
  } else if (name.length > MAX_NAME_LENGTH) {
    errors.push(`姓名不能超过${MAX_NAME_LENGTH}个字符`);
  }

  const amount = Number(record.amount || 0);
  if (!Number.isFinite(amount) || amount <= 0) {
    errors.push('金额必须为正数');
  } else if (amount > MAX_AMOUNT) {
    errors.push(`金额不能超过${MAX_AMOUNT}`);
  }

  if (record.type && !VALID_TYPES.includes(record.type)) {
    errors.push('类型无效');
  }

  if (record.scene && !VALID_SCENES.includes(record.scene)) {
    errors.push('场景无效');
  }

  const remark = String(record.remark || '').trim();
  if (remark.length > MAX_REMARK_LENGTH) {
    errors.push(`备注不能超过${MAX_REMARK_LENGTH}个字符`);
  }

  if (record.date && !/^\d{4}-\d{2}-\d{2}$/.test(record.date)) {
    errors.push('日期格式无效');
  }

  if (record.needReminder && record.reminderDate) {
    const reminderStr = String(record.reminderDate).trim();
    if (!/^(\d{4}-\d{2}-\d{2})(\s\d{2}:\d{2})?$/.test(reminderStr)) {
      errors.push('提醒日期格式无效');
    }
  }

  return errors;
}

function validateMemoInput(memo = {}) {
  const errors = [];

  const title = String(memo.title || '').trim();
  if (!title) {
    errors.push('标题不能为空');
  } else if (title.length > MAX_NAME_LENGTH) {
    errors.push(`标题不能超过${MAX_NAME_LENGTH}个字符`);
  }

  if (memo.repeat && !VALID_MEMO_REPEATS.includes(memo.repeat)) {
    errors.push('重复类型无效');
  }

  if (memo.remindTime) {
    const timeStr = String(memo.remindTime).trim();
    if (!/^(\d{4}-\d{2}-\d{2})(\s\d{2}:\d{2})?$/.test(timeStr)) {
      errors.push('提醒时间格式无效');
    }
  }

  const remark = String(memo.remark || '').trim();
  if (remark.length > MAX_REMARK_LENGTH) {
    errors.push(`备注不能超过${MAX_REMARK_LENGTH}个字符`);
  }

  return errors;
}

async function ensureCollection(name) {
  try {
    await db.createCollection(name);
  } catch (error) {
    return null;
  }
}

async function logOperation(openid, action, detail = {}) {
  try {
    await ensureCollection(COLLECTION_LOGS);
    await db.collection(COLLECTION_LOGS).add({
      data: {
        openid,
        action,
        detail,
        timestamp: Date.now(),
        createdAt: new Date()
      }
    });
  } catch (error) {
    console.error('logOperation failed:', error);
  }
}

async function createBackup(openid, reason) {
  try {
    await ensureCollection(COLLECTION_BACKUPS);
    const records = await listOwnedRawRecords(openid);
    const memos = await listOwnedRawMemos(openid);

    if (records.length === 0 && memos.length === 0) {
      return { skipped: true, reason: '无数据需要备份' };
    }

    const backupData = {
      openid,
      reason,
      recordCount: records.length,
      memoCount: memos.length,
      records: records,
      memos: memos,
      createdAt: Date.now()
    };

    await db.collection(COLLECTION_BACKUPS).add({
      data: backupData
    });

    await cleanupOldBackups(openid);

    return { success: true, recordCount: records.length, memoCount: memos.length };
  } catch (error) {
    console.error('createBackup failed:', error);
    return { success: false, error: error.message };
  }
}

async function cleanupOldBackups(openid) {
  try {
    const cutoffTime = Date.now() - MAX_BACKUP_AGE_DAYS * 24 * 60 * 60 * 1000;
    const backups = await fetchDocsByWhere(COLLECTION_BACKUPS, {
      openid,
      createdAt: _.lt(cutoffTime)
    });

    for (const backup of backups) {
      await db.collection(COLLECTION_BACKUPS).doc(backup._id).remove();
    }

    const recentBackups = await fetchDocsByWhere(COLLECTION_BACKUPS, {
      openid
    });

    const sortedBackups = recentBackups.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    if (sortedBackups.length > MAX_BACKUPS_PER_USER) {
      const toRemove = sortedBackups.slice(MAX_BACKUPS_PER_USER);
      for (const backup of toRemove) {
        await db.collection(COLLECTION_BACKUPS).doc(backup._id).remove();
      }
    }
  } catch (error) {
    console.error('cleanupOldBackups failed:', error);
  }
}

async function getDashboardOverview(openid, time = '本月') {
  const whereClause = buildRecordWhereClause(openid, { time });

  const $ = db.command.aggregate;
  const pipeline = db.collection(COLLECTION_RECORDS)
    .aggregate()
    .match(whereClause)
    .group({
      _id: null,
      expense: $.sum($.cond([$.eq(['$type', 'expense']), '$amount', 0])),
      income: $.sum($.cond([$.eq(['$type', 'income']), '$amount', 0]))
    })
    .end();

  const result = await pipeline;
  const data = result.list || [];

  if (data.length === 0) {
    return { expense: 0, income: 0 };
  }

  return {
    expense: normalizeAmount(data[0].expense),
    income: normalizeAmount(data[0].income)
  };
}

async function getDashboardReminders(openid) {
  const reminderWhereClause = _.or([
    { openid, needReminder: true },
    { _openid: openid, needReminder: true }
  ]);

  const $ = db.command.aggregate;
  const pipeline = db.collection(COLLECTION_RECORDS)
    .aggregate()
    .match(reminderWhereClause)
    .group({
      _id: null,
      count: $.sum(1),
      total: $.sum('$amount'),
      names: $.push('$name')
    })
    .end();

  const result = await pipeline;
  const data = result.list || [];

  if (data.length === 0) {
    return { count: 0, total: 0, names: [] };
  }

  return {
    count: data[0].count || 0,
    total: normalizeAmount(data[0].total),
    names: (data[0].names || []).slice(0, 3)
  };
}

async function listGiftReminderRecords(openid) {
  const reminderWhereClause = _.or([
    { openid, needReminder: true, reminderDate: _.neq('') },
    { _openid: openid, needReminder: true, reminderDate: _.neq('') }
  ]);
  const reminderField = {
    name: true,
    amount: true,
    scene: true,
    reminderDate: true,
    needReminder: true,
    type: true,
    date: true,
    createdAt: true
  };
  const records = await fetchDocsByWhere(COLLECTION_RECORDS, reminderWhereClause, reminderField);
  return records
    .map((item) => normalizeOutputRecord(item))
    .sort((left, right) => String(left.reminderDate || '').localeCompare(String(right.reminderDate || '')));
}

async function getStatsOverview(openid, time = '本年') {
  const whereClause = buildRecordWhereClause(openid, { time });

  const $ = db.command.aggregate;
  const pipeline = db.collection(COLLECTION_RECORDS)
    .aggregate()
    .match(whereClause)
    .group({
      _id: null,
      expense: $.sum($.cond([$.eq(['$type', 'expense']), '$amount', 0])),
      income: $.sum($.cond([$.eq(['$type', 'income']), '$amount', 0]))
    })
    .end();

  const result = await pipeline;
  const data = result.list || [];

  if (data.length === 0) {
    return { expense: 0, income: 0 };
  }

  return {
    expense: normalizeAmount(data[0].expense),
    income: normalizeAmount(data[0].income)
  };
}

async function getListSummaryByAggregate(openid, filters = {}) {
  const whereClause = buildRecordWhereClause(openid, filters);

  const $ = db.command.aggregate;
  const pipeline = db.collection(COLLECTION_RECORDS)
    .aggregate()
    .match(whereClause)
    .group({
      _id: null,
      expense: $.sum($.cond([$.eq(['$type', 'expense']), '$amount', 0])),
      income: $.sum($.cond([$.eq(['$type', 'income']), '$amount', 0]))
    })
    .end();

  const result = await pipeline;
  const data = result.list || [];
  const expense = data.length > 0 ? normalizeAmount(data[0].expense) : 0;
  const income = data.length > 0 ? normalizeAmount(data[0].income) : 0;

  return {
    income,
    expense,
    net: normalizeAmount(income - expense)
  };
}

async function getSceneStatsByAggregate(openid, time = '本年') {
  const whereClause = buildRecordWhereClause(openid, { time });

  const $ = db.command.aggregate;
  const pipeline = db.collection(COLLECTION_RECORDS)
    .aggregate()
    .match(whereClause)
    .group({
      _id: '$scene',
      expense: $.sum($.cond([$.eq(['$type', 'expense']), '$amount', 0])),
      income: $.sum($.cond([$.eq(['$type', 'income']), '$amount', 0]))
    })
    .sort({ _id: 1 })
    .end();

  const result = await pipeline;
  const data = result.list || [];

  return data.map((item) => ({
    scene: item._id || '其他',
    expense: normalizeAmount(item.expense),
    income: normalizeAmount(item.income)
  }));
}

async function fetchDocsByWhere(collection, whereClause, fieldSpec) {
  const pageSize = 100;
  let offset = 0;
  let hasMore = true;
  const allDocs = [];

  while (hasMore) {
    let query = db.collection(collection)
      .where(whereClause)
      .skip(offset)
      .limit(pageSize);

    if (fieldSpec) {
      query = query.field(fieldSpec);
    }

    const result = await query.get();

    const data = result.data || [];
    allDocs.push(...data);
    hasMore = data.length === pageSize;
    offset += data.length;
  }

  return allDocs;
}

async function fetchRecordsByWhere(whereClause) {
  return fetchDocsByWhere(COLLECTION_RECORDS, whereClause);
}

async function listOwnedRecordDates(openid) {
  const dateField = {
    _id: true,
    date: true
  };
  const [customOwnedDates, systemOwnedDates] = await Promise.all([
    fetchDocsByWhere(COLLECTION_RECORDS, { openid }, dateField),
    fetchDocsByWhere(COLLECTION_RECORDS, { _openid: openid }, dateField)
  ]);

  const recordMap = {};
  [...customOwnedDates, ...systemOwnedDates].forEach((item) => {
    if (item && item._id) {
      recordMap[item._id] = item;
    }
  });

  return Object.keys(recordMap).map((id) => recordMap[id]);
}

async function getAvailableYearsForUser(openid) {
  return getAvailableYears(await listOwnedRecordDates(openid));
}

async function listOwnedRawRecords(openid) {
  const [customOwnedRecords, systemOwnedRecords] = await Promise.all([
    fetchRecordsByWhere({ openid }),
    fetchRecordsByWhere({ _openid: openid })
  ]);

  const recordMap = {};
  [...customOwnedRecords, ...systemOwnedRecords].forEach((item) => {
    if (item && item._id) {
      recordMap[item._id] = item;
    }
  });

  return Object.keys(recordMap).map((id) => recordMap[id]);
}

async function listOwnedRawMemos(openid) {
  const [customOwnedMemos, systemOwnedMemos] = await Promise.all([
    fetchDocsByWhere(COLLECTION_MEMOS, { openid }),
    fetchDocsByWhere(COLLECTION_MEMOS, { _openid: openid })
  ]);

  const memoMap = {};
  [...customOwnedMemos, ...systemOwnedMemos].forEach((item) => {
    if (item && item._id) {
      memoMap[item._id] = item;
    }
  });

  return Object.keys(memoMap).map((id) => memoMap[id]);
}

function sortRecords(records = []) {
  return [...records].sort((left, right) => {
    if (left.date !== right.date) {
      return right.date.localeCompare(left.date);
    }
    return (right.createdAt || 0) - (left.createdAt || 0);
  });
}

async function listAllRecords(openid) {
  await ensureCollection(COLLECTION_RECORDS);
  return sortRecords((await listOwnedRawRecords(openid)).map((item) => normalizeOutputRecord(item)));
}

async function listRecordsPaged(openid, options = {}) {
  await ensureCollection(COLLECTION_RECORDS);

  const {
    offset = 0,
    limit = 100,
    filters = {},
    includeMeta = true
  } = options;
  const includeSummary = options.includeSummary == null ? includeMeta : !!options.includeSummary;
  const includeYears = options.includeYears == null ? includeMeta : !!options.includeYears;

  const whereClause = buildRecordWhereClause(openid, filters);
  let availableYears = [];
  let summary = null;
  if (includeYears) {
    availableYears = getAvailableYears(await listOwnedRecordDates(openid));
  }
  if (includeSummary) {
    summary = await getListSummaryByAggregate(openid, filters);
  }

  const countResult = await db.collection(COLLECTION_RECORDS).where(whereClause).count();
  const total = countResult.total;

  const pagedResult = await db.collection(COLLECTION_RECORDS)
    .where(whereClause)
    .orderBy('date', 'desc')
    .orderBy('createdAt', 'desc')
    .skip(offset)
    .limit(Math.min(limit, 100))
    .get();

  const data = (pagedResult.data || []).map((item) => normalizeOutputRecord(item));

  return {
    data,
    total,
    hasMore: offset + limit < total,
    summary,
    availableYears
  };
}

async function listAllMemos(openid) {
  await ensureCollection(COLLECTION_MEMOS);
  const memos = await listOwnedRawMemos(openid);
  return memos.map((item) => normalizeOutputMemo(item)).sort((a, b) => {
    if (a.completed !== b.completed) {
      return a.completed ? 1 : -1;
    }
    if (a.remindTime && b.remindTime) {
      return a.remindTime.localeCompare(b.remindTime);
    }
    if (a.remindTime) return -1;
    if (b.remindTime) return 1;
    return (b.createdAt || 0) - (a.createdAt || 0);
  });
}

function matchesTime(recordDate, currentTime) {
  if (currentTime === '全部') {
    return true;
  }

  const beijing = getBeijingYearMonth();
  const [year, month] = String(recordDate || '').split('-').map((item) => Number(item));

  if (!year || !month) {
    return false;
  }

  if (currentTime === '本年') {
    return year === beijing.year;
  }

  if (currentTime === '本月') {
    return year === beijing.year && month === beijing.month;
  }

  if (currentTime.includes('~')) {
    const [start, end] = currentTime.split('~');
    return recordDate >= start && recordDate <= end;
  }

  return String(recordDate || '').startsWith(currentTime);
}

function matchesMonth(recordDate, currentMonth) {
  if (currentMonth === '全部') {
    return true;
  }
  const [year, month] = String(recordDate || '').split('-').map((item) => Number(item));

  if (!year || !month) {
    return false;
  }
  const monthValue = Number(String(currentMonth).replace('月', ''));
  return month === monthValue;
}

function buildRecordWhereClause(openid, filters = {}) {
  const { type = '全部', scene = '全部', time = '全部', month = '全部', year = '', dates = [], keyword = '' } = filters;

  const conditions = {};

  if (type !== '全部') {
    conditions.type = type === '随礼' ? 'expense' : 'income';
  }

  if (scene !== '全部') {
    conditions.scene = scene;
  }

  if (dates && dates.length > 0) {
    conditions.date = _.in(dates);
  } else if (year && month !== '全部') {
    const monthValue = String(Number(String(month).replace('月', ''))).padStart(2, '0');
    const monthPrefix = `${year}-${monthValue}`;
    conditions.date = _.gte(`${monthPrefix}-01`).and(_.lte(`${monthPrefix}-31`));
  } else if (year) {
    conditions.date = _.gte(`${year}-01-01`).and(_.lte(`${year}-12-31`));
  } else if (month !== '全部') {
    const monthValue = String(Number(String(month).replace('月', ''))).padStart(2, '0');
    if (monthValue !== 'NaN') {
      conditions.date = db.RegExp({ regexp: `^\\d{4}-${monthValue}-`, options: '' });
    }
  } else if (time !== '全部') {
    if (time === '本月') {
      const { year, month } = getBeijingYearMonth();
      const monthPrefix = `${year}-${String(month).padStart(2, '0')}`;
      conditions.date = _.gte(`${monthPrefix}-01`).and(_.lte(`${monthPrefix}-31`));
    } else if (time === '本年') {
      const { year } = getBeijingYearMonth();
      conditions.date = _.gte(`${year}-01-01`).and(_.lte(`${year}-12-31`));
    } else if (time.includes('~')) {
      const [start, end] = time.split('~');
      conditions.date = _.gte(start).and(_.lte(end));
    } else {
      conditions.date = db.RegExp({ regexp: `^${time}`, options: '' });
    }
  }

  if (keyword) {
    return _.or([
      { openid, ...conditions, name: db.RegExp({ regexp: keyword, options: 'i' }) },
      { openid, ...conditions, scene: db.RegExp({ regexp: keyword, options: 'i' }) },
      { openid, ...conditions, remark: db.RegExp({ regexp: keyword, options: 'i' }) },
      { _openid: openid, ...conditions, name: db.RegExp({ regexp: keyword, options: 'i' }) },
      { _openid: openid, ...conditions, scene: db.RegExp({ regexp: keyword, options: 'i' }) },
      { _openid: openid, ...conditions, remark: db.RegExp({ regexp: keyword, options: 'i' }) }
    ]);
  }

  return _.or([
    { openid, ...conditions },
    { _openid: openid, ...conditions }
  ]);
}

function filterRecords(records = [], filters = {}) {
  const { type = '全部', scene = '全部', time = '全部', month = '全部', year = '', dates = [], keyword = '' } = filters;

  return records.filter((item) => {
    const matchesType = type === '全部'
      ? true
      : type === '随礼'
        ? item.type === 'expense'
        : item.type === 'income';
    const matchesScene = scene === '全部' ? true : item.scene === scene;
    const matchesYear = year ? String(item.date || '').startsWith(`${year}-`) : true;
    const matchesTimeFilter = dates && dates.length > 0 ? true : matchesTime(item.date, time);
    const matchesMonthFilter = dates && dates.length > 0 ? true : matchesMonth(item.date, month);
    
    if (dates && dates.length > 0) {
      if (!dates.includes(item.date)) return false;
    }

    if (keyword) {
      const kw = keyword.toLowerCase();
      const keywordFields = [
        item.name,
        item.scene,
        item.remark,
        item.date,
        item.type === 'expense' ? '随礼' : '收礼',
        String(item.amount || '')
      ];
      const matchesKeyword = keywordFields.some((field) => String(field || '').toLowerCase().includes(kw));
      if (!matchesKeyword) return false;
    }

    return matchesType && matchesScene && matchesYear && matchesTimeFilter && matchesMonthFilter;
  });
}

function getAvailableYears(records = []) {
  const yearMap = {};
  records.forEach((item) => {
    const year = String(item && item.date ? item.date : '').slice(0, 4);
    if (/^\d{4}$/.test(year)) {
      yearMap[year] = true;
    }
  });
  return Object.keys(yearMap).sort((left, right) => Number(right) - Number(left));
}

function getOverview(records = []) {
  const summary = records.reduce((result, item) => {
    if (item.type === 'expense') {
      result.expense += normalizeAmount(item.amount);
    } else {
      result.income += normalizeAmount(item.amount);
    }
    return result;
  }, {
    expense: 0,
    income: 0
  });

  const netValue = Number((summary.income - summary.expense).toFixed(2));

  return {
    expense: formatAmount(summary.expense),
    income: formatAmount(summary.income),
    expenseCompact: formatCompactAmount(summary.expense),
    incomeCompact: formatCompactAmount(summary.income),
    netAmount: formatAmount(Math.abs(netValue)),
    netCompact: formatCompactAmount(Math.abs(netValue)),
    net: `${netValue >= 0 ? '+' : '-'}${formatAmount(Math.abs(netValue))}`,
    netValue
  };
}

function getReminderSummary(records = []) {
  const reminderRecords = records.filter((item) => item.needReminder);

  return {
    count: reminderRecords.length,
    total: formatAmount(reminderRecords.reduce((sum, item) => sum + normalizeAmount(item.amount), 0)),
    names: reminderRecords.slice(0, 3).map((item) => String(item.name || '').slice(0, 1))
  };
}

function getRecentRecords(records = [], limit = 3) {
  return records.slice(0, limit).map((item) => ({
    ...item,
    amount: formatAmount(item.amount)
  }));
}

function getSceneStats(records = []) {
  const statMap = {};

  records.forEach((item) => {
    if (!statMap[item.scene]) {
      statMap[item.scene] = {
        scene: item.scene,
        expense: 0,
        income: 0
      };
    }

    if (item.type === 'expense') {
      statMap[item.scene].expense += normalizeAmount(item.amount);
    } else {
      statMap[item.scene].income += normalizeAmount(item.amount);
    }
  });

  return Object.keys(statMap).map((scene) => {
    const current = statMap[scene];
    const total = current.expense + current.income || 1;

    return {
      scene,
      totalValue: current.expense + current.income,
      expense: formatAmount(current.expense),
      income: formatAmount(current.income),
      expenseRatio: Number(((current.expense / total) * 100).toFixed(0)),
      incomeRatio: Number(((current.income / total) * 100).toFixed(0))
    };
  }).sort((left, right) => {
    return right.totalValue - left.totalValue;
  }).map(({ totalValue, ...item }) => item);
}

async function getRecordDetail(openid, id) {
  const result = await db.collection(COLLECTION_RECORDS).doc(id).get().catch(() => ({ data: null }));

  if (!result.data || !belongsToUser(result.data, openid)) {
    return null;
  }

  return normalizeOutputRecord(result.data);
}

async function getMemoDetail(openid, id) {
  const result = await db.collection(COLLECTION_MEMOS).doc(id).get().catch(() => ({ data: null }));

  if (!result.data || !belongsToUser(result.data, openid)) {
    return null;
  }

  return normalizeOutputMemo(result.data);
}

async function saveRecord(openid, record = {}) {
  const validationErrors = validateRecordInput(record);
  if (validationErrors.length > 0) {
    throw new Error(`数据校验失败：${validationErrors.join('；')}`);
  }

  const timestamp = Date.now();
  const payload = {
    name: String(record.name || '').trim(),
    amount: normalizeAmount(record.amount),
    scene: record.scene || '结婚',
    date: record.date || formatDate(new Date()),
    remark: String(record.remark || '').trim(),
    type: record.type === 'income' ? 'income' : 'expense',
    needReminder: !!record.needReminder,
    reminderDate: record.needReminder ? String(record.reminderDate || '').trim() : '',
    voucher: record.voucher || '',
    updatedAt: timestamp
  };

  if (record.id) {
    const existingRecord = await getRecordDetail(openid, record.id);

    if (!existingRecord) {
      throw new Error('未找到可编辑的记录');
    }

    await db.collection(COLLECTION_RECORDS).doc(record.id).update({
      data: payload
    });

    await logOperation(openid, 'updateRecord', {
      recordId: record.id,
      name: payload.name,
      amount: payload.amount
    });

    return await getRecordDetail(openid, record.id) || {
      id: record.id,
      ...payload
    };
  }

  const result = await db.collection(COLLECTION_RECORDS).add({
    data: {
      openid,
      ...payload,
      createdAt: timestamp
    }
  });

  await logOperation(openid, 'createRecord', {
    recordId: result._id,
    name: payload.name,
    amount: payload.amount
  });

  return await getRecordDetail(openid, result._id) || {
    id: result._id,
    ...payload,
    createdAt: timestamp
  };
}

async function saveBatchRecords(openid, records = []) {
  if (!Array.isArray(records) || records.length === 0) {
    throw new Error('批量保存数据不能为空');
  }

  if (records.length > MAX_BATCH_SIZE) {
    throw new Error(`单次批量保存不能超过${MAX_BATCH_SIZE}条`);
  }

  let successCount = 0;
  const failedItems = [];

  for (let index = 0; index < records.length; index += 1) {
    const item = records[index];
    const validationErrors = validateRecordInput(item);

    if (validationErrors.length > 0) {
      failedItems.push({ index, errors: validationErrors });
      continue;
    }

    const payload = {
      name: String(item.name || '').trim(),
      amount: normalizeAmount(item.amount),
      scene: item.scene || '结婚',
      date: item.date || formatDate(new Date()),
      remark: String(item.remark || '').trim(),
      type: item.type === 'expense' ? 'expense' : 'income',
      needReminder: !!item.needReminder,
      reminderDate: item.needReminder ? String(item.reminderDate || '').trim() : '',
      voucher: item.voucher || '',
      openid,
      createdAt: Date.now() + index,
      updatedAt: Date.now() + index
    };

    if (!payload.name || payload.amount <= 0) {
      failedItems.push({ index, errors: ['姓名为空或金额无效'] });
      continue;
    }

    await db.collection(COLLECTION_RECORDS).add({
      data: payload
    });
    successCount += 1;
  }

  await logOperation(openid, 'saveBatchRecords', {
    total: records.length,
    successCount,
    failedCount: failedItems.length
  });

  return {
    count: successCount,
    failed: failedItems
  };
}

async function deleteRecord(openid, id) {
  const existingRecord = await getRecordDetail(openid, id);

  if (!existingRecord) {
    return { id };
  }

  await logOperation(openid, 'deleteRecord', {
    recordId: id,
    name: existingRecord.name,
    amount: existingRecord.amount,
    scene: existingRecord.scene,
    date: existingRecord.date
  });

  await db.collection(COLLECTION_RECORDS).doc(id).remove();

  return { id };
}

async function clearAllRecords(openid) {
  try {
    await createBackup(openid, 'clearAll');
  } catch (e) {
    console.error('Backup failed, continuing with clear:', e);
  }

  const BATCH_SIZE = 100;
  let totalDeleted = 0;

  while (true) {
    const records = await db.collection(COLLECTION_RECORDS)
      .where({ _openid: openid })
      .limit(BATCH_SIZE)
      .get();

    if (!records.data || records.data.length === 0) break;

    const deletePromises = records.data.map(doc =>
      db.collection(COLLECTION_RECORDS).doc(doc._id).remove().catch(() => {})
    );
    await Promise.all(deletePromises);
    totalDeleted += records.data.length;

    if (records.data.length < BATCH_SIZE) break;
  }

  let totalMemosDeleted = 0;
  while (true) {
    const memos = await db.collection(COLLECTION_MEMOS)
      .where({ _openid: openid })
      .limit(BATCH_SIZE)
      .get();

    if (!memos.data || memos.data.length === 0) break;

    const deletePromises = memos.data.map(doc =>
      db.collection(COLLECTION_MEMOS).doc(doc._id).remove().catch(() => {})
    );
    await Promise.all(deletePromises);
    totalMemosDeleted += memos.data.length;

    if (memos.data.length < BATCH_SIZE) break;
  }

  try {
    await logOperation(openid, 'clearAll', {
      recordCount: totalDeleted,
      memoCount: totalMemosDeleted
    });
  } catch (e) {
    console.error('Log operation failed:', e);
  }

  return { count: totalDeleted };
}

async function saveMemo(openid, memo = {}) {
  const validationErrors = validateMemoInput(memo);
  if (validationErrors.length > 0) {
    throw new Error(`数据校验失败：${validationErrors.join('；')}`);
  }

  const timestamp = Date.now();
  const payload = {
    title: String(memo.title || '').trim(),
    remindTime: memo.remindTime || '',
    contactName: String(memo.contactName || '').trim(),
    contactId: String(memo.contactId || '').trim(),
    recordId: String(memo.recordId || '').trim(),
    remark: String(memo.remark || '').trim(),
    repeat: memo.repeat || 'none',
    completed: !!memo.completed,
    updatedAt: timestamp
  };

  if (memo.id) {
    const existingMemo = await getMemoDetail(openid, memo.id);
    if (!existingMemo) {
      throw new Error('未找到可编辑的备忘');
    }

    await db.collection(COLLECTION_MEMOS).doc(memo.id).update({
      data: payload
    });

    await logOperation(openid, 'updateMemo', {
      memoId: memo.id,
      title: payload.title
    });

    return await getMemoDetail(openid, memo.id) || {
      id: memo.id,
      ...payload
    };
  }

  const result = await db.collection(COLLECTION_MEMOS).add({
    data: {
      openid,
      ...payload,
      createdAt: timestamp
    }
  });

  await logOperation(openid, 'createMemo', {
    memoId: result._id,
    title: payload.title
  });

  return await getMemoDetail(openid, result._id) || {
    id: result._id,
    ...payload,
    createdAt: timestamp
  };
}

async function deleteMemo(openid, id) {
  const existingMemo = await getMemoDetail(openid, id);

  if (!existingMemo) {
    return { id };
  }

  await logOperation(openid, 'deleteMemo', {
    memoId: id,
    title: existingMemo.title
  });

  await db.collection(COLLECTION_MEMOS).doc(id).remove();

  return { id };
}

async function toggleMemoComplete(openid, id) {
  const existingMemo = await getMemoDetail(openid, id);
  if (!existingMemo) {
    throw new Error('未找到该备忘');
  }

  const newCompleted = !existingMemo.completed;
  await db.collection(COLLECTION_MEMOS).doc(id).update({
    data: {
      completed: newCompleted,
      updatedAt: Date.now()
    }
  });

  await logOperation(openid, 'toggleMemoComplete', {
    memoId: id,
    title: existingMemo.title,
    completed: newCompleted
  });

  return await getMemoDetail(openid, id);
}

async function batchCompleteMemos(openid, ids = []) {
  if (!Array.isArray(ids) || ids.length === 0) {
    return { count: 0 };
  }

  let count = 0;
  for (const id of ids) {
    try {
      const memo = await getMemoDetail(openid, id);
      if (memo && !memo.completed) {
        await db.collection(COLLECTION_MEMOS).doc(id).update({
          data: { completed: true, updatedAt: Date.now() }
        });
        count += 1;
      }
    } catch (error) {
      continue;
    }
  }

  await logOperation(openid, 'batchCompleteMemos', { count, total: ids.length });

  return { count };
}

async function batchDeleteMemos(openid, ids = []) {
  if (!Array.isArray(ids) || ids.length === 0) {
    return { count: 0 };
  }

  let count = 0;
  for (const id of ids) {
    try {
      const memo = await getMemoDetail(openid, id);
      if (memo) {
        await db.collection(COLLECTION_MEMOS).doc(id).remove();
        count += 1;
      }
    } catch (error) {
      continue;
    }
  }

  await logOperation(openid, 'batchDeleteMemos', { count, total: ids.length });

  return { count };
}

async function getOperationLogs(openid, limit = 50) {
  await ensureCollection(COLLECTION_LOGS);
  const logs = await fetchDocsByWhere(COLLECTION_LOGS, { openid });
  return logs
    .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
    .slice(0, limit)
    .map((item) => {
      const { _id, _openid, ...rest } = item;
      return rest;
    });
}

async function getBackups(openid) {
  await ensureCollection(COLLECTION_BACKUPS);
  const backups = await fetchDocsByWhere(COLLECTION_BACKUPS, { openid });
  return backups
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
    .map((item) => {
      const { _id, _openid, records, memos, ...rest } = item;
      return {
        id: _id,
        ...rest
      };
    });
}

async function restoreBackup(openid, backupId) {
  await ensureCollection(COLLECTION_BACKUPS);
  const backupDoc = await db.collection(COLLECTION_BACKUPS).doc(backupId).get().catch(() => ({ data: null }));

  if (!backupDoc.data || !belongsToUser(backupDoc.data, openid)) {
    throw new Error('未找到该备份');
  }

  const backup = backupDoc.data;

  await createBackup(openid, 'restoreBackup_pre_restore');

  const currentRecords = await listOwnedRawRecords(openid);
  for (const record of currentRecords) {
    await db.collection(COLLECTION_RECORDS).doc(record._id).remove();
  }

  const currentMemos = await listOwnedRawMemos(openid);
  for (const memo of currentMemos) {
    await db.collection(COLLECTION_MEMOS).doc(memo._id).remove();
  }

  const backupRecords = backup.records || [];
  for (const record of backupRecords) {
    const { _id, ...rest } = record;
    await db.collection(COLLECTION_RECORDS).add({ data: rest });
  }

  const backupMemos = backup.memos || [];
  for (const memo of backupMemos) {
    const { _id, ...rest } = memo;
    await db.collection(COLLECTION_MEMOS).add({ data: rest });
  }

  await logOperation(openid, 'restoreBackup', {
    backupId,
    restoredRecordCount: backupRecords.length,
    restoredMemoCount: backupMemos.length
  });

  return {
    success: true,
    recordCount: backupRecords.length,
    memoCount: backupMemos.length
  };
}

function bufferFromUnknown(input) {
  if (!input) {
    return Buffer.from('');
  }
  if (Buffer.isBuffer(input)) {
    return input;
  }
  if (typeof input === 'string') {
    return Buffer.from(input, 'utf8');
  }
  if (input instanceof ArrayBuffer) {
    return Buffer.from(input);
  }
  if (ArrayBuffer.isView(input)) {
    return Buffer.from(input.buffer);
  }
  return Buffer.from(String(input), 'utf8');
}

function requestJson(urlValue, options = {}, bodyBuffer = null) {
  return new Promise((resolve, reject) => {
    const urlObject = new URL(urlValue);
    const request = https.request({
      method: options.method || 'POST',
      hostname: urlObject.hostname,
      port: urlObject.port || 443,
      path: `${urlObject.pathname}${urlObject.search}`,
      headers: options.headers || {}
    }, (response) => {
      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => {
        const rawBody = Buffer.concat(chunks).toString('utf8');

        if (response.statusCode < 200 || response.statusCode >= 300) {
          reject(new Error(`语音服务请求失败：${response.statusCode} ${rawBody}`));
          return;
        }

        try {
          resolve(JSON.parse(rawBody || '{}'));
        } catch (error) {
          reject(new Error('语音服务返回了无法解析的数据'));
        }
      });
    });

    request.on('error', (error) => reject(error));

    if (bodyBuffer && bodyBuffer.length) {
      request.write(bodyBuffer);
    }
    request.end();
  });
}

function detectAudioExtension(fileID = '') {
  const normalized = String(fileID || '').toLowerCase();
  if (normalized.endsWith('.wav')) {
    return 'wav';
  }
  if (normalized.endsWith('.m4a')) {
    return 'm4a';
  }
  if (normalized.endsWith('.aac')) {
    return 'aac';
  }
  return 'mp3';
}

function detectImageMimeType(fileID = '') {
  const normalized = String(fileID || '').toLowerCase();
  if (normalized.endsWith('.png')) {
    return 'image/png';
  }
  if (normalized.endsWith('.webp')) {
    return 'image/webp';
  }
  if (normalized.endsWith('.gif')) {
    return 'image/gif';
  }
  return 'image/jpeg';
}

function createMultipartBody({ fileBuffer, fileName, model, language, prompt }) {
  const boundary = `----fenziasr${Date.now()}${Math.random().toString(16).slice(2, 8)}`;
  const lineBreak = '\r\n';
  const parts = [];

  const appendField = (name, value) => {
    if (!value) {
      return;
    }
    parts.push(Buffer.from(`--${boundary}${lineBreak}`));
    parts.push(Buffer.from(`Content-Disposition: form-data; name="${name}"${lineBreak}${lineBreak}`));
    parts.push(Buffer.from(`${value}${lineBreak}`));
  };

  appendField('model', model);
  appendField('language', language);
  appendField('prompt', prompt);

  parts.push(Buffer.from(`--${boundary}${lineBreak}`));
  parts.push(Buffer.from(`Content-Disposition: form-data; name="file"; filename="${fileName}"${lineBreak}`));
  parts.push(Buffer.from(`Content-Type: application/octet-stream${lineBreak}${lineBreak}`));
  parts.push(fileBuffer);
  parts.push(Buffer.from(lineBreak));
  parts.push(Buffer.from(`--${boundary}--${lineBreak}`));

  return {
    boundary,
    body: Buffer.concat(parts)
  };
}

async function transcribeAudioByOpenAI(fileID, language = 'zh', prompt = '') {
  const apiKey = process.env.ASR_API_KEY || '';
  const apiUrl = process.env.ASR_API_URL || 'https://api.siliconflow.cn/v1/audio/transcriptions';
  const model = process.env.ASR_MODEL || 'FunAudioLLM/SenseVoiceSmall';

  if (!apiKey) {
    throw new Error('未配置 ASR_API_KEY');
  }

  const downloaded = await cloud.downloadFile({
    fileID
  });
  const fileBuffer = bufferFromUnknown(downloaded.fileContent);
  const extension = detectAudioExtension(fileID);
  const fileName = `voice.${extension}`;
  const multipart = createMultipartBody({
    fileBuffer,
    fileName,
    model,
    language,
    prompt: prompt || process.env.ASR_PROMPT || ''
  });

  const response = await requestJson(apiUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': `multipart/form-data; boundary=${multipart.boundary}`,
      'Content-Length': multipart.body.length
    }
  }, multipart.body);

  const text = String(response.text || '').trim();
  if (!text) {
    throw new Error('语音服务未返回有效文本');
  }
  return text;
}

function extractMessageContent(content) {
  if (!content) {
    return '';
  }

  if (typeof content === 'string') {
    return content;
  }

  if (Array.isArray(content)) {
    return content
      .map((item) => (item && item.text ? String(item.text) : ''))
      .join('\n');
  }

  return String(content);
}

function collectItemsFromUnknown(value) {
  if (!value) {
    return [];
  }
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value === 'object') {
    if (Array.isArray(value.items)) {
      return value.items;
    }
    if (Array.isArray(value.list)) {
      return value.list;
    }
    if (Array.isArray(value.data)) {
      return value.data;
    }
  }
  return [];
}

function normalizePhotoResultText(rawText = '') {
  const text = String(rawText || '').trim();
  if (!text) {
    return '';
  }

  const codeBlockMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const jsonCandidate = codeBlockMatch ? codeBlockMatch[1].trim() : text;
  const normalizedJsonSource = jsonCandidate
    .replace(/，/g, ',')
    .replace(/：/g, ':');

  let jsonItems = [];
  try {
    const parsed = JSON.parse(normalizedJsonSource);
    jsonItems = collectItemsFromUnknown(parsed);
  } catch (error) {
    jsonItems = [];
  }

  if (jsonItems.length) {
    const linesFromJson = jsonItems
      .map((item) => {
        const name = String((item && (item.name || item.person || item.姓名)) || '').trim();
        const amount = String((item && (item.amount || item.money || item.金额)) || '').trim();
        if (!name || !amount) {
          return '';
        }
        return `${name} ${amount}元`;
      })
      .filter(Boolean);

    if (linesFromJson.length) {
      return linesFromJson.join('\n');
    }
  }

  const compactText = text
    .replace(/\r/g, '\n')
    .replace(/[；;]/g, '\n')
    .replace(/[。！？!?]/g, '\n');
  const pairPattern = /([\u4e00-\u9fa5A-Za-z·]{1,20})\s*[:：-]?\s*([零一二两三四五六七八九十百千万点\d]+(?:\.\d+)?)(?:\s*(?:元|块))?/g;
  const pairs = [];
  let matched = pairPattern.exec(compactText);

  while (matched) {
    const name = String(matched[1] || '').trim();
    const amount = String(matched[2] || '').trim();
    if (name && amount) {
      pairs.push(`${name} ${amount}元`);
    }
    matched = pairPattern.exec(compactText);
  }

  if (pairs.length) {
    return pairs.join('\n');
  }

  return compactText
    .split('\n')
    .map((line) => line.replace(/^\s*\d+[.)、]\s*/, '').trim())
    .filter(Boolean)
    .join('\n');
}

function parseModelCandidates(rawCandidates = '') {
  return String(rawCandidates || '')
    .split('|')
    .map((item) => item.trim())
    .filter(Boolean);
}

async function recognizePhotoByVision(fileID) {
  const apiKey = process.env.OCR_API_KEY || process.env.ASR_API_KEY || '';
  const apiUrl = process.env.OCR_API_URL || 'https://api.siliconflow.cn/v1/chat/completions';
  const model = process.env.OCR_MODEL || 'Qwen/Qwen2.5-VL-72B-Instruct';
  const maxTokens = Number(process.env.OCR_MAX_TOKENS || 280);

  if (!apiKey) {
    throw new Error('未配置 OCR_API_KEY 或 ASR_API_KEY');
  }

  const downloaded = await cloud.downloadFile({
    fileID
  });
  const imageBuffer = bufferFromUnknown(downloaded.fileContent);
  const mimeType = detectImageMimeType(fileID);
  const imageDataUrl = `data:${mimeType};base64,${imageBuffer.toString('base64')}`;
  const fallbackModels = parseModelCandidates(process.env.OCR_MODEL_CANDIDATES);
  const modelCandidates = [model, ...fallbackModels, 'Qwen/Qwen2.5-VL-72B-Instruct', 'Qwen/Qwen2-VL-72B-Instruct', 'deepseek-ai/deepseek-vl2']
    .filter((item, index, array) => array.indexOf(item) === index);

  let lastError = null;

  for (let index = 0; index < modelCandidates.length; index += 1) {
    const currentModel = modelCandidates[index];
    const bodyObject = {
      model: currentModel,
      temperature: 0.1,
      max_tokens: Number.isFinite(maxTokens) ? maxTokens : 700,
      messages: [{
        role: 'system',
        content: '你是礼单图片识别助手。请识别礼单并优先输出JSON数组，格式：[{"name":"张三","amount":"500"}]。若无法输出JSON，则每行仅输出：姓名 金额元。禁止解释文字。'
      }, {
        role: 'user',
        content: [{
          type: 'text',
          text: '请提取图片中的姓名和金额，只保留有效条目。'
        }, {
          type: 'image_url',
          image_url: {
            url: imageDataUrl
          }
        }]
      }]
    };

    try {
      const response = await requestJson(apiUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        }
      }, Buffer.from(JSON.stringify(bodyObject), 'utf8'));

      const outputText = extractMessageContent(
        response
        && response.choices
        && response.choices[0]
        && response.choices[0].message
        && response.choices[0].message.content
      ).trim();

      if (!outputText) {
        throw new Error('图片识别未返回有效文本');
      }

      const normalized = normalizePhotoResultText(outputText);
      if (!normalized) {
        throw new Error('图片识别结果无法解析');
      }

      return normalized;
    } catch (error) {
      lastError = error;
      const message = String((error && error.message) || error || '');
      if (message.includes('Model does not exist') || message.includes('"code":20012))')) {
        continue;
      }
      throw error;
    }
  }

  throw lastError || new Error('图片识别失败');
}

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext();

  try {
    switch (event.action) {
      case 'dashboard': {
        const [overviewData, remindersData] = await Promise.all([
          getDashboardOverview(OPENID, '本月'),
          getDashboardReminders(OPENID)
        ]);

        return {
          success: true,
          data: {
            overview: {
              expense: formatAmount(overviewData.expense),
              income: formatAmount(overviewData.income),
              expenseCompact: formatCompactAmount(overviewData.expense),
              incomeCompact: formatCompactAmount(overviewData.income),
              netAmount: formatAmount(Math.abs(overviewData.income - overviewData.expense)),
              netCompact: formatCompactAmount(Math.abs(overviewData.income - overviewData.expense)),
              net: `${overviewData.income - overviewData.expense >= 0 ? '+' : '-'}${formatAmount(Math.abs(overviewData.income - overviewData.expense))}`,
              netValue: Number((overviewData.income - overviewData.expense).toFixed(2))
            },
            reminders: {
              count: remindersData.count,
              total: formatAmount(remindersData.total),
              names: remindersData.names.map((name) => String(name || '').slice(0, 1))
            }
          }
        };
      }
      case 'giftReminders':
        return {
          success: true,
          data: await listGiftReminderRecords(OPENID)
        };
      case 'list': {
        const {
          offset = 0,
          limit = 100,
          filters = {},
          includeMeta = true,
          includeSummary = includeMeta,
          includeYears = includeMeta
        } = event;
        const result = await listRecordsPaged(OPENID, {
          offset,
          limit,
          filters,
          includeMeta,
          includeSummary,
          includeYears
        });
        return {
          success: true,
          data: result.data,
          total: result.total,
          hasMore: result.hasMore,
          summary: result.summary,
          availableYears: result.availableYears
        };
      }
      case 'availableYears':
        return {
          success: true,
          data: await getAvailableYearsForUser(OPENID)
        };
      case 'detail':
        return {
          success: true,
          data: await getRecordDetail(OPENID, event.id)
        };
      case 'save':
        return {
          success: true,
          data: await saveRecord(OPENID, event.record || {})
        };
      case 'saveBatch':
        return {
          success: true,
          data: await saveBatchRecords(OPENID, event.records || [])
        };
      case 'delete':
        return {
          success: true,
          data: await deleteRecord(OPENID, event.id)
        };
      case 'batchDelete': {
        const ids = event.ids || [];
        if (!Array.isArray(ids) || ids.length === 0) {
          return { success: true, data: { count: 0 } };
        }
        let batchDeleteCount = 0;
        for (const id of ids) {
          try {
            await db.collection(COLLECTION_RECORDS).doc(id).remove();
            batchDeleteCount += 1;
          } catch (error) {
            continue;
          }
        }
        await logOperation(OPENID, 'batchDeleteRecords', { count: batchDeleteCount, total: ids.length });
        return { success: true, data: { count: batchDeleteCount } };
      }
      case 'listAll': {
        const listAllWhereClause = buildRecordWhereClause(OPENID, event.filters || {});
        const allFilteredRecords = await fetchRecordsByWhere(listAllWhereClause);
        const normalizedAllRecords = allFilteredRecords.map((item) => normalizeOutputRecord(item));
        return {
          success: true,
          data: sortRecords(normalizedAllRecords)
        };
      }
      case 'clearAll':
        return {
          success: true,
          data: await clearAllRecords(OPENID)
        };
      case 'stats': {
        const timeParam = event.time || '本年';

        const [overviewData, sceneStatsData] = await Promise.all([
          getStatsOverview(OPENID, timeParam),
          getSceneStatsByAggregate(OPENID, timeParam)
        ]);

        const netValue = Number((overviewData.income - overviewData.expense).toFixed(2));

        return {
          success: true,
          data: {
            overview: {
              expense: formatAmount(overviewData.expense),
              income: formatAmount(overviewData.income),
              expenseCompact: formatCompactAmount(overviewData.expense),
              incomeCompact: formatCompactAmount(overviewData.income),
              netAmount: formatAmount(Math.abs(netValue)),
              netCompact: formatCompactAmount(Math.abs(netValue)),
              net: `${netValue >= 0 ? '+' : '-'}${formatAmount(Math.abs(netValue))}`,
              netValue
            },
            sceneStats: sceneStatsData
          }
        };
      }
      case 'transcribe':
        return {
          success: true,
          data: await transcribeAudioByOpenAI(event.fileID, event.language || 'zh', event.prompt || '')
        };
      case 'recognizePhoto':
        return {
          success: true,
          data: await recognizePhotoByVision(event.fileID)
        };

      case 'memoList': {
        const memos = await listAllMemos(OPENID);
        return { success: true, data: memos };
      }
      case 'memoDetail':
        return {
          success: true,
          data: await getMemoDetail(OPENID, event.id)
        };
      case 'memoSave':
        return {
          success: true,
          data: await saveMemo(OPENID, event.memo || {})
        };
      case 'memoDelete':
        return {
          success: true,
          data: await deleteMemo(OPENID, event.id)
        };
      case 'memoToggleComplete':
        return {
          success: true,
          data: await toggleMemoComplete(OPENID, event.id)
        };
      case 'memoBatchComplete':
        return {
          success: true,
          data: await batchCompleteMemos(OPENID, event.ids || [])
        };
      case 'memoBatchDelete':
        return {
          success: true,
          data: await batchDeleteMemos(OPENID, event.ids || [])
        };

      case 'logs':
        return {
          success: true,
          data: await getOperationLogs(OPENID, event.limit || 50)
        };
      case 'backups':
        return {
          success: true,
          data: await getBackups(OPENID)
        };
      case 'restoreBackup':
        return {
          success: true,
          data: await restoreBackup(OPENID, event.backupId)
        };

      default:
        return {
          success: false,
          errMsg: '未知操作类型'
        };
    }
  } catch (error) {
    await logOperation(OPENID, 'error', {
      action: event.action,
      error: error.message || String(error)
    }).catch(() => {});

    return {
      success: false,
      errMsg: error.message || '服务执行失败'
    };
  }
};
