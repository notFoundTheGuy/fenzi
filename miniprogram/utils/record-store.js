const STORAGE_KEY = 'fenzi-records';
const STORAGE_INIT_KEY = 'fenzi-records-initialized';

let _recordsCache = null;
let _cacheValid = false;

function formatDate(date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function createId() {
  return `rec_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
}

function getRelativeDate(offsetDays) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return formatDate(date);
}

const DEFAULT_RECORDS = [
  {
    id: 'mock_1',
    name: '张三',
    amount: 1000,
    scene: '结婚',
    date: getRelativeDate(-2),
    remark: '大学室友',
    type: 'expense',
    needReminder: false,
    reminderDate: '',
    voucher: '',
    createdAt: Date.now() - 200000
  },
  {
    id: 'mock_2',
    name: '李四',
    amount: 500,
    scene: '生子',
    date: getRelativeDate(-6),
    remark: '老家亲戚',
    type: 'income',
    needReminder: true,
    reminderDate: getRelativeDate(20),
    voucher: '',
    createdAt: Date.now() - 180000
  },
  {
    id: 'mock_3',
    name: '王五',
    amount: 800,
    scene: '乔迁',
    date: getRelativeDate(-15),
    remark: '',
    type: 'expense',
    needReminder: false,
    reminderDate: '',
    voucher: '',
    createdAt: Date.now() - 160000
  },
  {
    id: 'mock_4',
    name: '赵六',
    amount: 600,
    scene: '寿宴',
    date: getRelativeDate(-28),
    remark: '长辈',
    type: 'expense',
    needReminder: false,
    reminderDate: '',
    voucher: '',
    createdAt: Date.now() - 140000
  },
  {
    id: 'mock_5',
    name: '孙七',
    amount: 1200,
    scene: '升学',
    date: getRelativeDate(-40),
    remark: '同学',
    type: 'income',
    needReminder: true,
    reminderDate: getRelativeDate(45),
    voucher: '',
    createdAt: Date.now() - 120000
  }
];

function normalizeAmount(amount) {
  const value = Number(amount || 0);
  return Number.isFinite(value) ? Number(value.toFixed(2)) : 0;
}

function normalizeRecord(record = {}) {
  const reminderDate = String(record.reminderDate || '').trim();
  return {
    id: record.id || createId(),
    name: String(record.name || '').trim(),
    amount: normalizeAmount(record.amount),
    scene: record.scene || '结婚',
    date: record.date || formatDate(new Date()),
    remark: String(record.remark || '').trim(),
    type: record.type === 'income' ? 'income' : 'expense',
    needReminder: !!record.needReminder,
    reminderDate: reminderDate,
    voucher: record.voucher || '',
    createdAt: record.createdAt || Date.now(),
    updatedAt: Date.now()
  };
}

function sortRecords(records = []) {
  return [...records].sort((left, right) => {
    if (left.date !== right.date) {
      return right.date.localeCompare(left.date);
    }
    return (right.createdAt || 0) - (left.createdAt || 0);
  });
}

function getStoredRecords() {
  if (_cacheValid && _recordsCache) {
    return _recordsCache;
  }

  const records = wx.getStorageSync(STORAGE_KEY);
  const initialized = wx.getStorageSync(STORAGE_INIT_KEY);

  if (!initialized && !Array.isArray(records)) {
    const seededRecords = sortRecords(DEFAULT_RECORDS.map((item) => normalizeRecord(item)));
    wx.setStorageSync(STORAGE_KEY, seededRecords);
    wx.setStorageSync(STORAGE_INIT_KEY, true);
    _recordsCache = seededRecords;
    _cacheValid = true;
    return seededRecords;
  }

  if (!initialized) {
    wx.setStorageSync(STORAGE_INIT_KEY, true);
  }

  if (!Array.isArray(records)) {
    _recordsCache = [];
    _cacheValid = true;
    return [];
  }

  _recordsCache = sortRecords(records.map((item) => normalizeRecord(item)));
  _cacheValid = true;
  return _recordsCache;
}

function persistRecords(records) {
  const nextRecords = sortRecords(records.map((item) => normalizeRecord(item)));
  wx.setStorageSync(STORAGE_KEY, nextRecords);
  _recordsCache = nextRecords;
  _cacheValid = true;
  return nextRecords;
}

function invalidateCache() {
  _recordsCache = null;
  _cacheValid = false;
}

function listRecords() {
  return getStoredRecords();
}

function getRecordById(id) {
  return getStoredRecords().find((item) => item.id === id) || null;
}

function saveRecord(record) {
  const records = getStoredRecords();
  const nextRecord = normalizeRecord(record);
  const targetIndex = records.findIndex((item) => item.id === nextRecord.id);

  if (targetIndex > -1) {
    records[targetIndex] = {
      ...records[targetIndex],
      ...nextRecord,
      updatedAt: Date.now()
    };
  } else {
    records.unshift(nextRecord);
  }

  return persistRecords(records);
}

function saveBatchRecords(records = []) {
  const currentRecords = getStoredRecords();
  const normalizedRecords = records
    .map((item) => normalizeRecord(item))
    .filter((item) => item.name && item.amount > 0);

  return persistRecords([...normalizedRecords, ...currentRecords]);
}

function deleteRecord(id) {
  const records = getStoredRecords().filter((item) => item.id !== id);
  return persistRecords(records);
}

function clearAllRecords() {
  wx.setStorageSync(STORAGE_KEY, []);
  wx.setStorageSync(STORAGE_INIT_KEY, true);
}

function matchesTime(recordDate, currentTime) {
  if (currentTime === '全部') {
    return true;
  }

  const today = new Date();
  const [year, month] = String(recordDate || '').split('-').map((item) => Number(item));

  if (!year || !month) {
    return false;
  }

  if (currentTime === '本年') {
    return year === today.getFullYear();
  }

  if (currentTime === '本月') {
    return year === today.getFullYear() && month === today.getMonth() + 1;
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

function filterRecords(filters = {}) {
  const {
    type = '全部',
    scene = '全部',
    time = '全部',
    month = '全部',
    year = '',
    keyword = '',
    dates = []
  } = filters;
  const records = getStoredRecords();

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
      const matchesKeyword = keywordFields.some((field) =>
        String(field || '').toLowerCase().includes(kw));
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

function getOverview(time = '本月') {
  const records = filterRecords({ time });
  const summary = records.reduce((result, item) => {
    if (item.type === 'expense') {
      result.expense += item.amount;
    } else {
      result.income += item.amount;
    }
    return result;
  }, { expense: 0, income: 0 });

  const net = summary.income - summary.expense;

  return {
    expense: formatAmount(summary.expense),
    income: formatAmount(summary.income),
    expenseCompact: formatCompactAmount(summary.expense),
    incomeCompact: formatCompactAmount(summary.income),
    netAmount: formatAmount(Math.abs(net)),
    netCompact: formatCompactAmount(Math.abs(net)),
    net: `${net >= 0 ? '+' : '-'}${formatAmount(Math.abs(net))}`,
    netValue: net
  };
}

function getRecentRecords(limit = 3) {
  return getStoredRecords().slice(0, limit).map((item) => ({
    ...item,
    amount: formatAmount(item.amount)
  }));
}

function getReminderSummary() {
  const records = getStoredRecords().filter((item) => item.needReminder);

  return {
    count: records.length,
    total: formatAmount(records.reduce((sum, item) => sum + item.amount, 0)),
    names: records.slice(0, 3).map((item) => item.name.slice(0, 1))
  };
}

function getSceneStats(time = '本年') {
  const statMap = {};

  filterRecords({ time }).forEach((item) => {
    if (!statMap[item.scene]) {
      statMap[item.scene] = {
        scene: item.scene,
        expense: 0,
        income: 0
      };
    }

    if (item.type === 'expense') {
      statMap[item.scene].expense += item.amount;
    } else {
      statMap[item.scene].income += item.amount;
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

function filterRecordsFromArray(records, time) {
  return records.filter((item) => matchesTime(item.date, time));
}

function getOverviewFromArray(records) {
  const summary = records.reduce((result, item) => {
    if (item.type === 'expense') {
      result.expense += item.amount;
    } else {
      result.income += item.amount;
    }
    return result;
  }, { expense: 0, income: 0 });

  const net = summary.income - summary.expense;

  return {
    expense: formatAmount(summary.expense),
    income: formatAmount(summary.income),
    expenseCompact: formatCompactAmount(summary.expense),
    incomeCompact: formatCompactAmount(summary.income),
    netAmount: formatAmount(Math.abs(net)),
    netCompact: formatCompactAmount(Math.abs(net)),
    net: `${net >= 0 ? '+' : '-'}${formatAmount(Math.abs(net))}`,
    netValue: net
  };
}

function getSceneStatsFromArray(records) {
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
      statMap[item.scene].expense += item.amount;
    } else {
      statMap[item.scene].income += item.amount;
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

module.exports = {
  createId,
  clearAllRecords,
  deleteRecord,
  filterRecords,
  filterRecordsFromArray,
  formatAmount,
  formatCompactAmount,
  formatDate,
  getOverview,
  getOverviewFromArray,
  getRecentRecords,
  getRecordById,
  getReminderSummary,
  getSceneStats,
  getSceneStatsFromArray,
  getAvailableYears,
  listRecords,
  saveBatchRecords,
  saveRecord
};
