const localStore = require('./record-store');
const memoStore = require('./memo-store');

const FUNCTION_NAME = 'recordService';
let hasWarnedMissingFunction = false;
let hasWarnedLocalMode = false;
let lastCloudFailureTime = 0;
const CLOUD_RETRY_INTERVAL = 30000;

function canUseCloud() {
  if (Date.now() - lastCloudFailureTime < CLOUD_RETRY_INTERVAL) {
    return false;
  }

  try {
    const app = getApp();
    return !!(wx.cloud && app && app.globalData && app.globalData.env);
  } catch (error) {
    return false;
  }
}

function enableLocalMode(reason) {
  lastCloudFailureTime = Date.now();
  if (!hasWarnedLocalMode) {
    hasWarnedLocalMode = true;
    console.warn(`云端记录服务当前不可用，已切换本地模式：${reason}`);
  }
}

function resetCloudMode() {
  lastCloudFailureTime = 0;
  hasWarnedLocalMode = false;
}

function callRecordFunction(action, payload = {}) {
  return new Promise((resolve, reject) => {
    wx.cloud.callFunction({
      name: FUNCTION_NAME,
      data: {
        action,
        ...payload
      },
      success: ({ result }) => {
        if (result && result.success) {
          resolve(result);
          return;
        }

        const errorMsg = (result && result.errMsg) || '云函数调用失败';
        console.error('云函数调用失败:', action, errorMsg, result);
        reject(new Error(errorMsg));
      },
      fail: (error) => {
        console.error('云函数调用失败:', action, error);
        reject(error);
      }
    });
  });
}

function isFunctionNotFoundError(error) {
  const message = String((error && error.message) || error || '');
  return message.includes('FunctionName parameter could not be found')
    || message.includes('FUNCTION_NOT_FOUND')
    || message.includes('errCode: -501000');
}

function isFunctionTimeoutError(error) {
  const message = String((error && error.message) || error || '');
  return message.includes('Invoking task timed out')
    || message.includes('FUNCTIONS_TIME_LIMIT_EXCEEDED')
    || message.includes('errCode: -504003');
}

function isServiceBalanceInsufficientError(error) {
  const message = String((error && error.message) || error || '');
  return message.includes('"code":30001')
    || message.includes('balance is insufficient')
    || message.includes('余额不足');
}

function isValidationError(error) {
  const message = String((error && error.message) || error || '');
  return message.includes('数据校验失败');
}

function logCloudFallback(scene, error) {
  const errorMessage = String((error && error.message) || error || '');
  const errCode = error && (error.errCode || error.code);
  const errMsg = error && (error.errMsg || error.errMessage);
  
  console.error(`${scene} 云函数调用失败:`, {
    message: errorMessage,
    errCode,
    errMsg,
    error
  });

  if (isFunctionNotFoundError(error)) {
    if (!hasWarnedMissingFunction) {
      hasWarnedMissingFunction = true;
      console.warn(`未找到已部署的云函数 ${FUNCTION_NAME}，当前先回退到本地数据模式。请在微信开发者工具中上传并部署该云函数。`);
    }
    enableLocalMode('未部署 recordService 云函数');
    return;
  }

  if (isFunctionTimeoutError(error)) {
    enableLocalMode('云函数执行超时');
    return;
  }

  if (isServiceBalanceInsufficientError(error)) {
    enableLocalMode('云服务余额不足');
    return;
  }

  enableLocalMode(`云函数调用失败：${errorMessage}`);
}

function uploadFile(cloudPath, filePath) {
  return new Promise((resolve, reject) => {
    wx.cloud.uploadFile({
      cloudPath,
      filePath,
      success: resolve,
      fail: reject
    });
  });
}

function createCloudPath(folder, filePath) {
  const extensionMatch = String(filePath || '').match(/\.[^./?]+$/);
  const extension = extensionMatch ? extensionMatch[0] : '.jpg';
  return `${folder}/${Date.now()}_${Math.random().toString(16).slice(2, 8)}${extension}`;
}

function shouldUploadFile(filePath) {
  return filePath
    && typeof filePath === 'string'
    && !filePath.startsWith('cloud://')
    && !filePath.startsWith('http://')
    && !filePath.startsWith('https://');
}

function normalizeRecord(record) {
  if (!record) {
    return null;
  }

  const numericAmount = Number(
    String(record.amount == null ? 0 : record.amount).replace(/,/g, '')
  );

  return {
    ...record,
    id: record.id || record._id || '',
    amount: Number.isFinite(numericAmount) ? numericAmount : 0,
    needReminder: !!record.needReminder
  };
}

function parseAmountValue(value) {
  const normalized = Number(String(value == null ? 0 : value).replace(/,/g, ''));
  return Number.isFinite(normalized) ? normalized : 0;
}

function normalizeSceneStatsWithRatio(sceneStats = []) {
  return (sceneStats || []).map((item) => {
    const incomeValue = parseAmountValue(item && item.income);
    const expenseValue = parseAmountValue(item && item.expense);
    const total = incomeValue + expenseValue;
    let incomeRatio = 0;
    let expenseRatio = 0;

    if (total > 0) {
      incomeRatio = Number(((incomeValue / total) * 100).toFixed(0));
      expenseRatio = 100 - incomeRatio;

      // 保障可见性：两端都有值时，不让任意一端被四舍五入成 0%
      if (incomeValue > 0 && expenseValue > 0) {
        if (incomeRatio === 0) {
          incomeRatio = 1;
          expenseRatio = 99;
        } else if (expenseRatio === 0) {
          expenseRatio = 1;
          incomeRatio = 99;
        }
      }
    }

    return {
      ...item,
      incomeRatio,
      expenseRatio
    };
  });
}

function isSameRecord(left = {}, right = {}) {
  return String(left.name || '').trim() === String(right.name || '').trim()
    && Number(left.amount || 0) === Number(right.amount || 0)
    && String(left.scene || '') === String(right.scene || '')
    && String(left.date || '') === String(right.date || '')
    && String(left.type || '') === String(right.type || '')
    && String(left.remark || '').trim() === String(right.remark || '').trim();
}

async function findSavedRecordFromCloud(record = {}) {
  const records = await callRecordFunction('list', {
    filters: {
      type: '全部',
      scene: '全部',
      time: '全部'
    }
  });
  const normalizedRecords = (records || []).map((item) => normalizeRecord(item)).filter(Boolean);
  return normalizedRecords.find((item) => isSameRecord(item, record)) || null;
}

async function prepareRecordPayload(record = {}) {
  const payload = {
    ...record
  };

  if (canUseCloud() && shouldUploadFile(payload.voucher)) {
    const uploadResult = await uploadFile(createCloudPath('voucher', payload.voucher), payload.voucher);
    payload.voucher = uploadResult.fileID;
  }

  return payload;
}

async function getDashboardData() {
  if (canUseCloud()) {
    try {
      const result = await callRecordFunction('dashboard');
      return result.data;
    } catch (error) {
      logCloudFallback('dashboard', error);
    }
  }

  return {
    overview: localStore.getOverview('本月'),
    reminders: localStore.getReminderSummary()
  };
}

async function getRecordList(filters = {}, pagination = {}) {
  if (canUseCloud()) {
    try {
      const { offset = 0, limit = 100, fetchAll = true } = pagination;
      
      if (fetchAll) {
        const result = await callRecordFunction('listAll', { filters });
        const data = (result && result.data) || [];
        return data.map((item) => normalizeRecord(item)).filter(Boolean);
      } else {
        const result = await callRecordFunction('list', { offset, limit, filters });
        const data = (result && result.data) || [];
        const normalizedData = data.map((item) => normalizeRecord(item)).filter(Boolean);
        
        return {
          data: normalizedData,
          total: result.total || normalizedData.length,
          hasMore: result.hasMore || false
        };
      }
    } catch (error) {
      logCloudFallback('list', error);
    }
  }

  const { offset = 0, limit = 100 } = pagination;
  const filteredRecords = localStore.filterRecords(filters).map((item) => normalizeRecord(item));
  return {
    data: filteredRecords.slice(offset, offset + limit),
    total: filteredRecords.length,
    hasMore: offset + limit < filteredRecords.length
  };
}

async function getStatistics(time = '本年') {
  if (canUseCloud()) {
    try {
      const result = await callRecordFunction('stats', { time });
      const data = result.data || { overview: {}, sceneStats: [] };
      return {
        overview: data.overview || {},
        sceneStats: normalizeSceneStatsWithRatio(data.sceneStats)
      };
    } catch (error) {
      logCloudFallback('stats', error);
    }
  }

  const overview = localStore.getOverview(time);
  const sceneStats = normalizeSceneStatsWithRatio(localStore.getSceneStats(time));

  return {
    overview,
    sceneStats
  };
}

async function getRecordDetail(id) {
  if (canUseCloud()) {
    try {
      const record = await callRecordFunction('detail', { id });
      return record ? normalizeRecord(record) : null;
    } catch (error) {
      logCloudFallback('detail', error);
    }
  }

  return localStore.getRecordById(id);
}

async function saveRecord(record) {
  const payload = await prepareRecordPayload(record);

  if (canUseCloud()) {
    try {
      const savedRecord = await callRecordFunction('save', { record: payload });
      const normalizedRecord = normalizeRecord(savedRecord);
      if (normalizedRecord) {
        return normalizedRecord;
      }
      const matchedRecord = await findSavedRecordFromCloud(payload);
      if (matchedRecord) {
        return matchedRecord;
      }
      enableLocalMode('云端保存后无法回读详情');
    } catch (error) {
      if (isValidationError(error)) {
        throw error;
      }
      logCloudFallback('save', error);
    }
  }

  localStore.saveRecord(payload);

  if (payload.id) {
    return localStore.getRecordById(payload.id) || payload;
  }

  return localStore.listRecords()[0] || payload;
}

async function saveBatchRecords(records = []) {
  if (canUseCloud()) {
    try {
      const result = await callRecordFunction('saveBatch', { records });
      localStore.saveBatchRecords(records);
      return result;
    } catch (error) {
      if (isValidationError(error)) {
        throw error;
      }
      logCloudFallback('saveBatch', error);
    }
  }

  return localStore.saveBatchRecords(records);
}

async function transcribeAudio(filePath, options = {}) {
  if (!filePath) {
    throw new Error('缺少音频文件');
  }

  if (!canUseCloud()) {
    throw new Error('云能力不可用');
  }

  try {
    const uploadResult = await uploadFile(createCloudPath('voice', filePath), filePath);
    return await callRecordFunction('transcribe', {
      fileID: uploadResult.fileID,
      language: options.language || 'zh',
      prompt: options.prompt || ''
    });
  } catch (error) {
    if (isFunctionNotFoundError(error) || isFunctionTimeoutError(error)) {
      if (isFunctionTimeoutError(error)) {
        throw new Error('语音识别超时，请在云函数高级设置中调大 recordService 超时时间后重试');
      }
      throw new Error('语音识别服务不可用，请确认云函数已部署最新版本');
    } else if (isServiceBalanceInsufficientError(error)) {
      throw new Error('语音识别服务余额不足，请充值后重试');
    } else {
      logCloudFallback('transcribe', error);
    }
    throw error;
  }
}

async function recognizePhoto(filePath) {
  if (!filePath) {
    throw new Error('缺少图片文件');
  }

  if (!canUseCloud()) {
    throw new Error('云能力不可用');
  }

  try {
    const uploadResult = await uploadFile(createCloudPath('ocr', filePath), filePath);
    return await callRecordFunction('recognizePhoto', {
      fileID: uploadResult.fileID
    });
  } catch (error) {
    if (isFunctionNotFoundError(error) || isFunctionTimeoutError(error)) {
      if (isFunctionTimeoutError(error)) {
        throw new Error('图片识别超时，请在云函数高级设置中将 recordService 超时时间调大到 20-60 秒后重试');
      }
      throw new Error('图片识别服务不可用，请确认云函数已部署最新版本');
    } else if (isServiceBalanceInsufficientError(error)) {
      throw new Error('图片识别服务余额不足，请充值后重试');
    } else {
      logCloudFallback('recognizePhoto', error);
    }
    throw error;
  }
}

async function deleteRecord(id) {
  if (canUseCloud()) {
    try {
      const result = await callRecordFunction('delete', { id });
      localStore.deleteRecord(id);
      return result;
    } catch (error) {
      logCloudFallback('delete', error);
    }
  }

  return localStore.deleteRecord(id);
}

async function batchDeleteRecords(ids = []) {
  if (!Array.isArray(ids) || ids.length === 0) {
    return { count: 0 };
  }

  if (canUseCloud()) {
    try {
      const result = await callRecordFunction('batchDelete', { ids });
      ids.forEach((id) => localStore.deleteRecord(id));
      return result;
    } catch (error) {
      logCloudFallback('batchDelete', error);
    }
  }

  let count = 0;
  for (const id of ids) {
    try {
      localStore.deleteRecord(id);
      count += 1;
    } catch (error) {
      continue;
    }
  }
  return { count };
}

async function exportAllRecords(filters = {}) {
  if (canUseCloud()) {
    try {
      const result = await callRecordFunction('listAll', { filters });
      const data = (result && result.data) || [];
      return data.map((item) => normalizeRecord(item)).filter(Boolean);
    } catch (error) {
      logCloudFallback('listAll', error);
    }
  }

  return localStore.filterRecords(filters).map((item) => normalizeRecord(item));
}

async function clearAllData() {
  let cloudResult = null;

  if (canUseCloud()) {
    try {
      cloudResult = await callRecordFunction('clearAll');
      resetCloudMode();
    } catch (error) {
      logCloudFallback('clearAll', error);
    }
  }

  localStore.clearAllRecords();
  memoStore.clearAllMemos();
  wx.removeStorageSync('userInfo');
  wx.removeStorageSync('profileFetched');

  const app = getApp();
  if (app && app.globalData && app.globalData.userInfo) {
    app.globalData.userInfo = {
      avatarUrl: '',
      nickName: ''
    };
  }

  return cloudResult || {
    count: 0
  };
}

async function getMemoList(filter) {
  if (canUseCloud()) {
    try {
      const result = await callRecordFunction('memoList');
      const memos = (result && result.data) || [];
      if (!filter || filter === '全部') return memos;
      if (filter === '待完成') return memos.filter(m => !m.completed);
      if (filter === '已完成') return memos.filter(m => m.completed);
      return memos;
    } catch (error) {
      logCloudFallback('memoList', error);
      return memoStore.listMemos(filter);
    }
  }

  return memoStore.listMemos(filter);
}

async function getMemoDetail(id) {
  if (canUseCloud()) {
    try {
      return await callRecordFunction('memoDetail', { id });
    } catch (error) {
      logCloudFallback('memoDetail', error);
    }
  }

  return memoStore.getMemoById(id);
}

async function saveMemo(memo) {
  if (canUseCloud()) {
    try {
      return await callRecordFunction('memoSave', { memo });
    } catch (error) {
      if (isValidationError(error)) {
        throw error;
      }
      logCloudFallback('memoSave', error);
    }
  }

  return memoStore.saveMemo(memo);
}

async function deleteMemo(id) {
  if (canUseCloud()) {
    try {
      return await callRecordFunction('memoDelete', { id });
    } catch (error) {
      logCloudFallback('memoDelete', error);
    }
  }

  return memoStore.deleteMemo(id);
}

async function toggleMemoComplete(id) {
  if (canUseCloud()) {
    try {
      return await callRecordFunction('memoToggleComplete', { id });
    } catch (error) {
      logCloudFallback('memoToggleComplete', error);
    }
  }

  return memoStore.toggleMemoComplete(id);
}

async function batchCompleteMemos(ids) {
  if (canUseCloud()) {
    try {
      return await callRecordFunction('memoBatchComplete', { ids });
    } catch (error) {
      logCloudFallback('memoBatchComplete', error);
    }
  }

  return memoStore.batchComplete(ids);
}

async function batchDeleteMemos(ids) {
  if (canUseCloud()) {
    try {
      return await callRecordFunction('memoBatchDelete', { ids });
    } catch (error) {
      logCloudFallback('memoBatchDelete', error);
    }
  }

  return memoStore.batchDelete(ids);
}

async function getOperationLogs(limit) {
  if (canUseCloud()) {
    try {
      return await callRecordFunction('logs', { limit: limit || 50 });
    } catch (error) {
      logCloudFallback('logs', error);
    }
  }

  return [];
}

async function getBackups() {
  if (canUseCloud()) {
    try {
      return await callRecordFunction('backups');
    } catch (error) {
      logCloudFallback('backups', error);
    }
  }

  return [];
}

async function restoreBackup(backupId) {
  if (canUseCloud()) {
    try {
      return await callRecordFunction('restoreBackup', { backupId });
    } catch (error) {
      logCloudFallback('restoreBackup', error);
    }
  }

  throw new Error('云能力不可用，无法恢复备份');
}

module.exports = {
  batchCompleteMemos,
  batchDeleteMemos,
  batchDeleteRecords,
  clearAllData,
  deleteMemo,
  deleteRecord,
  exportAllRecords,
  getBackups,
  getDashboardData,
  getMemoDetail,
  getMemoList,
  getOperationLogs,
  getRecordDetail,
  getRecordList,
  getStatistics,
  isValidationError,
  recognizePhoto,
  resetCloudMode,
  restoreBackup,
  saveBatchRecords,
  saveMemo,
  saveRecord,
  toggleMemoComplete,
  transcribeAudio
};
