const assert = require('assert');

const storage = {};
global.wx = {
  getStorageSync(key) {
    return storage[key];
  },
  setStorageSync(key, value) {
    storage[key] = value;
  }
};
global.getApp = () => ({ globalData: {} });

const recordStore = require('../miniprogram/utils/record-store');
const { getAvailableYears, getRecordList } = require('../miniprogram/utils/record-service');

async function run() {
  recordStore.clearAllRecords();
  recordStore.saveBatchRecords([
    { id: 't1', name: 'A', amount: 100, scene: '结婚', date: '2023-01-01', type: 'income' },
    { id: 't2', name: 'B', amount: 40, scene: '结婚', date: '2024-03-02', type: 'expense' },
    { id: 't3', name: 'C', amount: 80, scene: '生子', date: '2024-06-09', type: 'income' },
    { id: 't4', name: 'D', amount: 50, scene: '乔迁', date: '2025-02-03', type: 'expense' }
  ]);

  const allResult = await getRecordList(
    { type: '全部', scene: '全部', time: '全部', year: '', keyword: '' },
    { offset: 0, limit: 20, fetchAll: false, includeMeta: true }
  );
  assert.strictEqual(allResult.total, 4, '全部筛选应返回 4 条');
  assert.deepStrictEqual(allResult.availableYears, ['2025', '2024', '2023'], '年份应倒序去重');
  assert.strictEqual(allResult.summary.income, 180, '收入汇总应为 180');
  assert.strictEqual(allResult.summary.expense, 90, '支出汇总应为 90');
  assert.strictEqual(allResult.summary.net, 90, '净额应为 90');

  const yearResult = await getRecordList(
    { type: '全部', scene: '全部', time: '全部', year: '2024', keyword: '' },
    { offset: 0, limit: 20, fetchAll: false, includeMeta: true }
  );
  assert.strictEqual(yearResult.total, 2, '2024 年应返回 2 条');
  assert.ok(yearResult.data.every((item) => String(item.date).startsWith('2024-')), '数据应全部属于 2024 年');
  assert.strictEqual(yearResult.summary.income, 80, '2024 年收入应为 80');
  assert.strictEqual(yearResult.summary.expense, 40, '2024 年支出应为 40');
  assert.strictEqual(yearResult.summary.net, 40, '2024 年净额应为 40');

  const pagedResult = await getRecordList(
    { type: '全部', scene: '全部', time: '全部', year: '', keyword: '' },
    { offset: 1, limit: 2, fetchAll: false, includeMeta: false }
  );
  assert.strictEqual(pagedResult.data.length, 2, '分页应返回 2 条');
  assert.strictEqual(pagedResult.summary, null, '翻页场景应跳过 summary 计算');
  assert.deepStrictEqual(pagedResult.availableYears, [], '翻页场景应跳过 availableYears 计算');

  const years = await getAvailableYears();
  assert.deepStrictEqual(years, ['2025', '2024', '2023'], '独立年份接口应返回倒序年份列表');
}

run()
  .then(() => {
    console.log('list-page smoke tests passed');
  })
  .catch((error) => {
    console.error('list-page smoke tests failed:', error && error.message ? error.message : error);
    process.exitCode = 1;
  });
