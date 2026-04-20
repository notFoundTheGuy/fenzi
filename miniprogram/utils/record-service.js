const FUNCTION_NAME = 'recordService';
let hasWarnedMissingFunction = false;

function canUseCloud() {
  try {
    const app = getApp();
    return !!(wx.cloud && app && app.globalData && app.globalData.env);
  } catch (error) {
    return false;
  }
}

function resetCloudMode() {
  // 已移除本地模式降级逻辑，保留空实现以兼容历史调用。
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
    || message.includes('FUNCTION_NOT_FOUND');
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
      console.warn(`未找到已部署的云函数 ${FUNCTION_NAME}。请在微信开发者工具中上传并部署该云函数。`);
    }
  }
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

function buildListSummary(records = []) {
  const totals = (records || []).reduce((result, item) => {
    const amount = Number(item && item.amount ? item.amount : 0);
    if (item && item.type === 'expense') {
      result.expense += amount;
    } else {
      result.income += amount;
    }
    return result;
  }, {
    income: 0,
    expense: 0
  });

  const net = Number((totals.income - totals.expense).toFixed(2));
  return {
    income: Number(totals.income.toFixed(2)),
    expense: Number(totals.expense.toFixed(2)),
    net
  };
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
  const result = await callRecordFunction('list', {
    filters: {
      type: '全部',
      scene: '全部',
      month: '全部'
    }
  });
  const records = (result && result.data) || [];
  const normalizedRecords = records.map((item) => normalizeRecord(item)).filter(Boolean);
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
  if (!canUseCloud()) throw new Error('云能力不可用');
  try {
    const result = await callRecordFunction('dashboard');
    return result.data;
  } catch (error) {
    logCloudFallback('dashboard', error);
    throw error;
  }
}

async function getGiftReminderRecords() {
  if (!canUseCloud()) throw new Error('云能力不可用');
  try {
    const result = await callRecordFunction('giftReminders');
    const data = (result && result.data) || [];
    return data.map((item) => normalizeRecord(item)).filter(Boolean);
  } catch (error) {
    logCloudFallback('giftReminders', error);
    throw error;
  }
}

async function getRecordList(filters = {}, pagination = {}) {
  if (!canUseCloud()) throw new Error('云能力不可用');
  const {
    offset = 0,
    limit = 100,
    fetchAll = true,
    includeMeta = true,
    includeSummary = includeMeta,
    includeYears = includeMeta
  } = pagination;
  try {
    if (fetchAll) {
      const result = await callRecordFunction('listAll', { filters });
      const data = (result && result.data) || [];
      return data.map((item) => normalizeRecord(item)).filter(Boolean);
    }

    const result = await callRecordFunction('list', {
      offset,
      limit,
      filters,
      includeSummary,
      includeYears
    });
    const data = (result && result.data) || [];
    const normalizedData = data.map((item) => normalizeRecord(item)).filter(Boolean);

    return {
      data: normalizedData,
      total: result.total || normalizedData.length,
      hasMore: result.hasMore || false,
      summary: includeSummary ? (result.summary || buildListSummary(normalizedData)) : null,
      availableYears: includeYears ? (Array.isArray(result.availableYears) ? result.availableYears : []) : []
    };
  } catch (error) {
    logCloudFallback('list', error);
    throw error;
  }
}

async function getStatistics(time = '本年') {
  if (!canUseCloud()) throw new Error('云能力不可用');
  try {
    const result = await callRecordFunction('stats', { time });
    const data = result.data || { overview: {}, sceneStats: [] };
    return {
      overview: data.overview || {},
      sceneStats: normalizeSceneStatsWithRatio(data.sceneStats)
    };
  } catch (error) {
    logCloudFallback('stats', error);
    throw error;
  }
}

async function getAvailableYears() {
  if (!canUseCloud()) throw new Error('云能力不可用');
  try {
    const result = await callRecordFunction('availableYears');
    return Array.isArray(result.data) ? result.data : [];
  } catch (error) {
    logCloudFallback('availableYears', error);
    throw error;
  }
}

async function getRecordDetail(id) {
  if (!canUseCloud()) throw new Error('云能力不可用');
  try {
    const result = await callRecordFunction('detail', { id });
    const record = result && result.data;
    return record ? normalizeRecord(record) : null;
  } catch (error) {
    logCloudFallback('detail', error);
    throw error;
  }
}

async function saveRecord(record) {
  const payload = await prepareRecordPayload(record);

  if (!canUseCloud()) throw new Error('云能力不可用');
  try {
    const result = await callRecordFunction('save', { record: payload });
    const savedRecord = result && result.data;
    const normalizedRecord = normalizeRecord(savedRecord);
    if (normalizedRecord) {
      return normalizedRecord;
    }
    const matchedRecord = await findSavedRecordFromCloud(payload);
    if (matchedRecord) {
      return matchedRecord;
    }
    throw new Error('云端保存后无法回读详情');
  } catch (error) {
    if (isValidationError(error)) {
      throw error;
    }
    logCloudFallback('save', error);
    throw error;
  }
}

async function saveBatchRecords(records = []) {
  if (!canUseCloud()) throw new Error('云能力不可用');
  try {
    return await callRecordFunction('saveBatch', { records });
  } catch (error) {
    if (isValidationError(error)) {
      throw error;
    }
    logCloudFallback('saveBatch', error);
    throw error;
  }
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
    const result = await callRecordFunction('transcribe', {
      fileID: uploadResult.fileID,
      language: options.language || 'zh',
      prompt: options.prompt || ''
    });
    return result && result.data ? result.data : '';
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
    const result = await callRecordFunction('recognizePhoto', {
      fileID: uploadResult.fileID
    });
    return result && result.data ? result.data : '';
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
  if (!canUseCloud()) throw new Error('云能力不可用');
  try {
    return await callRecordFunction('delete', { id });
  } catch (error) {
    logCloudFallback('delete', error);
    throw error;
  }
}

async function batchDeleteRecords(ids = []) {
  if (!Array.isArray(ids) || ids.length === 0) {
    return { count: 0 };
  }

  if (!canUseCloud()) throw new Error('云能力不可用');
  try {
    return await callRecordFunction('batchDelete', { ids });
  } catch (error) {
    logCloudFallback('batchDelete', error);
    throw error;
  }
}

async function exportAllRecords(filters = {}) {
  if (!canUseCloud()) throw new Error('云能力不可用');
  try {
    const result = await callRecordFunction('listAll', { filters });
    const data = (result && result.data) || [];
    return data.map((item) => normalizeRecord(item)).filter(Boolean);
  } catch (error) {
    logCloudFallback('listAll', error);
    throw error;
  }
}

async function clearAllData() {
  if (!canUseCloud()) throw new Error('云能力不可用');
  let cloudResult = null;
  try {
    cloudResult = await callRecordFunction('clearAll');
    resetCloudMode();
  } catch (error) {
    logCloudFallback('clearAll', error);
    throw error;
  }

  wx.removeStorageSync('userInfo');
  wx.removeStorageSync('profileFetched');

  const app = getApp();
  if (app && app.globalData && app.globalData.userInfo) {
    app.globalData.userInfo = {
      avatarUrl: '',
      nickName: ''
    };
  }

  return cloudResult || { count: 0 };
}

async function getMemoList(filter) {
  if (!canUseCloud()) throw new Error('云能力不可用');
  try {
    const result = await callRecordFunction('memoList');
    const memos = (result && result.data) || [];
    if (!filter || filter === '全部') return memos;
    if (filter === '待完成') return memos.filter(m => !m.completed);
    if (filter === '已完成') return memos.filter(m => m.completed);
    return memos;
  } catch (error) {
    logCloudFallback('memoList', error);
    throw error;
  }
}

async function getMemoDetail(id) {
  if (!canUseCloud()) throw new Error('云能力不可用');
  try {
    return await callRecordFunction('memoDetail', { id });
  } catch (error) {
    logCloudFallback('memoDetail', error);
    throw error;
  }
}

async function saveMemo(memo) {
  if (!canUseCloud()) throw new Error('云能力不可用');
  try {
    return await callRecordFunction('memoSave', { memo });
  } catch (error) {
    if (isValidationError(error)) {
      throw error;
    }
    logCloudFallback('memoSave', error);
    throw error;
  }
}

async function deleteMemo(id) {
  if (!canUseCloud()) throw new Error('云能力不可用');
  try {
    return await callRecordFunction('memoDelete', { id });
  } catch (error) {
    logCloudFallback('memoDelete', error);
    throw error;
  }
}

async function toggleMemoComplete(id) {
  if (!canUseCloud()) throw new Error('云能力不可用');
  try {
    return await callRecordFunction('memoToggleComplete', { id });
  } catch (error) {
    logCloudFallback('memoToggleComplete', error);
    throw error;
  }
}

async function batchCompleteMemos(ids) {
  if (!canUseCloud()) throw new Error('云能力不可用');
  try {
    return await callRecordFunction('memoBatchComplete', { ids });
  } catch (error) {
    logCloudFallback('memoBatchComplete', error);
    throw error;
  }
}

async function batchDeleteMemos(ids) {
  if (!canUseCloud()) throw new Error('云能力不可用');
  try {
    return await callRecordFunction('memoBatchDelete', { ids });
  } catch (error) {
    logCloudFallback('memoBatchDelete', error);
    throw error;
  }
}

async function getOperationLogs(limit) {
  if (!canUseCloud()) throw new Error('云能力不可用');
  try {
    return await callRecordFunction('logs', { limit: limit || 50 });
  } catch (error) {
    logCloudFallback('logs', error);
    throw error;
  }
}

async function getBackups() {
  if (!canUseCloud()) throw new Error('云能力不可用');
  try {
    return await callRecordFunction('backups');
  } catch (error) {
    logCloudFallback('backups', error);
    throw error;
  }
}

async function restoreBackup(backupId) {
  if (!canUseCloud()) throw new Error('云能力不可用，无法恢复备份');
  try {
    return await callRecordFunction('restoreBackup', { backupId });
  } catch (error) {
    logCloudFallback('restoreBackup', error);
    throw error;
  }
}

module.exports = {
  batchCompleteMemos,
  batchDeleteMemos,
  batchDeleteRecords,
  clearAllData,
  deleteMemo,
  deleteRecord,
  exportAllRecords,
  getAvailableYears,
  getBackups,
  getDashboardData,
  getGiftReminderRecords,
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
