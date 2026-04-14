const STORAGE_KEY = 'fenzi-memos';

function createId() {
  return `memo_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
}

function normalizeMemo(memo = {}) {
  return {
    id: memo.id || createId(),
    title: String(memo.title || '').trim(),
    remindTime: memo.remindTime || '',
    contactName: String(memo.contactName || '').trim(),
    contactId: String(memo.contactId || '').trim(),
    recordId: String(memo.recordId || '').trim(),
    remark: String(memo.remark || '').trim(),
    repeat: memo.repeat || 'none',
    completed: !!memo.completed,
    createdAt: memo.createdAt || Date.now(),
    updatedAt: Date.now()
  };
}

function sortMemos(memos = []) {
  return [...memos].sort((a, b) => {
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

function getStoredMemos() {
  const memos = wx.getStorageSync(STORAGE_KEY);
  if (!Array.isArray(memos)) {
    return [];
  }
  return sortMemos(memos.map(normalizeMemo));
}

function persistMemos(memos) {
  const nextMemos = sortMemos(memos.map(normalizeMemo));
  wx.setStorageSync(STORAGE_KEY, nextMemos);
  return nextMemos;
}

function listMemos(filter) {
  const memos = getStoredMemos();
  if (!filter || filter === '全部') return memos;
  if (filter === '待完成') return memos.filter(m => !m.completed);
  if (filter === '已完成') return memos.filter(m => m.completed);
  return memos;
}

function getMemoById(id) {
  return getStoredMemos().find(m => m.id === id) || null;
}

function saveMemo(memo) {
  const memos = getStoredMemos();
  const nextMemo = normalizeMemo(memo);
  const idx = memos.findIndex(m => m.id === nextMemo.id);
  if (idx > -1) {
    memos[idx] = { ...memos[idx], ...nextMemo, updatedAt: Date.now() };
  } else {
    memos.unshift(nextMemo);
  }
  return persistMemos(memos);
}

function deleteMemo(id) {
  const memos = getStoredMemos().filter(m => m.id !== id);
  return persistMemos(memos);
}

function toggleMemoComplete(id) {
  const memos = getStoredMemos();
  const idx = memos.findIndex(m => m.id === id);
  if (idx > -1) {
    memos[idx] = { ...memos[idx], completed: !memos[idx].completed, updatedAt: Date.now() };
  }
  return persistMemos(memos);
}

function batchComplete(ids) {
  const memos = getStoredMemos();
  ids.forEach(id => {
    const idx = memos.findIndex(m => m.id === id);
    if (idx > -1) {
      memos[idx] = { ...memos[idx], completed: true, updatedAt: Date.now() };
    }
  });
  return persistMemos(memos);
}

function batchDelete(ids) {
  const idSet = new Set(ids);
  const memos = getStoredMemos().filter(m => !idSet.has(m.id));
  return persistMemos(memos);
}

function getPendingMemoCount() {
  return getStoredMemos().filter(m => !m.completed).length;
}

function getMemoSummary() {
  const memos = getStoredMemos();
  const pending = memos.filter(m => !m.completed);
  return {
    total: memos.length,
    pendingCount: pending.length,
    completedCount: memos.length - pending.length
  };
}

function clearAllMemos() {
  wx.setStorageSync(STORAGE_KEY, []);
}

module.exports = {
  batchComplete,
  batchDelete,
  clearAllMemos,
  deleteMemo,
  getMemoById,
  getMemoSummary,
  getPendingMemoCount,
  getStoredMemos,
  listMemos,
  normalizeMemo,
  saveMemo,
  toggleMemoComplete
};
