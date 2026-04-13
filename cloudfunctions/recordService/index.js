const cloud = require('wx-server-sdk');
const https = require('https');
const { URL } = require('url');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const COLLECTION_NAME = 'records';

function formatDate(date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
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

async function ensureCollection() {
  try {
    await db.createCollection(COLLECTION_NAME);
  } catch (error) {
    return null;
  }
}

async function fetchRecordsByWhere(whereClause) {
  const pageSize = 100;
  let offset = 0;
  let hasMore = true;
  const allRecords = [];

  while (hasMore) {
    const result = await db.collection(COLLECTION_NAME)
      .where(whereClause)
      .skip(offset)
      .limit(pageSize)
      .get();

    const data = result.data || [];
    allRecords.push(...data);
    hasMore = data.length === pageSize;
    offset += data.length;
  }

  return allRecords;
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

function sortRecords(records = []) {
  return [...records].sort((left, right) => {
    if (left.date !== right.date) {
      return right.date.localeCompare(left.date);
    }
    return (right.createdAt || 0) - (left.createdAt || 0);
  });
}

async function listAllRecords(openid) {
  await ensureCollection();
  return sortRecords((await listOwnedRawRecords(openid)).map((item) => normalizeOutputRecord(item)));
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

  return String(recordDate || '').startsWith(currentTime);
}

function filterRecords(records = [], filters = {}) {
  const { type = '全部', scene = '全部', time = '全部' } = filters;

  return records.filter((item) => {
    const matchesType = type === '全部'
      ? true
      : type === '随礼'
        ? item.type === 'expense'
        : item.type === 'income';
    const matchesScene = scene === '全部' ? true : item.scene === scene;

    return matchesType && matchesScene && matchesTime(item.date, time);
  });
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
  const result = await db.collection(COLLECTION_NAME).doc(id).get().catch(() => ({ data: null }));

  if (!result.data || !belongsToUser(result.data, openid)) {
    return null;
  }

  return normalizeOutputRecord(result.data);
}

async function saveRecord(openid, record = {}) {
  const timestamp = Date.now();
  const payload = {
    name: String(record.name || '').trim(),
    amount: normalizeAmount(record.amount),
    scene: record.scene || '结婚',
    date: record.date || formatDate(new Date()),
    remark: String(record.remark || '').trim(),
    type: record.type === 'income' ? 'income' : 'expense',
    needReminder: !!record.needReminder,
    reminderDate: record.needReminder ? (record.reminderDate || '') : '',
    voucher: record.voucher || '',
    updatedAt: timestamp
  };

  if (record.id) {
    const existingRecord = await getRecordDetail(openid, record.id);

    if (!existingRecord) {
      throw new Error('未找到可编辑的记录');
    }

    await db.collection(COLLECTION_NAME).doc(record.id).update({
      data: payload
    });

    return await getRecordDetail(openid, record.id) || {
      id: record.id,
      ...payload
    };
  }

  const result = await db.collection(COLLECTION_NAME).add({
    data: {
      openid,
      ...payload,
      createdAt: timestamp
    }
  });

  return await getRecordDetail(openid, result._id) || {
    id: result._id,
    ...payload,
    createdAt: timestamp
  };
}

async function saveBatchRecords(openid, records = []) {
  let successCount = 0;

  for (let index = 0; index < records.length; index += 1) {
    const item = records[index];
    const payload = {
      name: String(item.name || '').trim(),
      amount: normalizeAmount(item.amount),
      scene: item.scene || '结婚',
      date: item.date || formatDate(new Date()),
      remark: String(item.remark || '').trim(),
      type: item.type === 'expense' ? 'expense' : 'income',
      needReminder: !!item.needReminder,
      reminderDate: item.needReminder ? (item.reminderDate || '') : '',
      voucher: item.voucher || '',
      openid,
      createdAt: Date.now() + index,
      updatedAt: Date.now() + index
    };

    if (!payload.name || payload.amount <= 0) {
      continue;
    }

    await db.collection(COLLECTION_NAME).add({
      data: payload
    });
    successCount += 1;
  }

  return {
    count: successCount
  };
}

async function deleteRecord(openid, id) {
  const existingRecord = await getRecordDetail(openid, id);

  if (!existingRecord) {
    return {
      id
    };
  }

  await db.collection(COLLECTION_NAME).doc(id).remove();

  return {
    id
  };
}

async function clearAllRecords(openid) {
  const ownedRecords = await listOwnedRawRecords(openid);

  for (let index = 0; index < ownedRecords.length; index += 1) {
    await db.collection(COLLECTION_NAME).doc(ownedRecords[index]._id).remove();
  }

  return {
    count: ownedRecords.length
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
      if (message.includes('Model does not exist') || message.includes('"code":20012')) {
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
        const records = await listAllRecords(OPENID);
        return {
          success: true,
          data: {
            overview: getOverview(filterRecords(records, { time: '本月' })),
            reminders: getReminderSummary(records),
            recentRecords: getRecentRecords(records, 3)
          }
        };
      }
      case 'list': {
        const records = await listAllRecords(OPENID);
        return {
          success: true,
          data: filterRecords(records, event.filters || {})
        };
      }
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
      case 'clearAll':
        return {
          success: true,
          data: await clearAllRecords(OPENID)
        };
      case 'stats': {
        const records = await listAllRecords(OPENID);
        const filteredRecords = filterRecords(records, { time: event.time || '本年' });

        return {
          success: true,
          data: {
            overview: getOverview(filteredRecords),
            sceneStats: getSceneStats(filteredRecords)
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
      default:
        return {
          success: false,
          errMsg: '未知操作类型'
        };
    }
  } catch (error) {
    return {
      success: false,
      errMsg: error.message || '服务执行失败'
    };
  }
};
