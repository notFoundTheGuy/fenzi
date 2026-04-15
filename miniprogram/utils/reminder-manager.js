const memoStore = require('./memo-store');
const recordStore = require('./record-store');
const { getRecordList, getMemoList } = require('./record-service');

const TEMPLATE_ID = 'xSsL8Xa6TWLHz9aQQhD9paFM4tJ2QAvSWHNyNAnG8NU';
const NOTIFIED_KEY = 'fenzi-reminder-notified';
const SUBSCRIBE_STATUS_KEY = 'fenzi-subscribe-status';
const SNOOZE_TODAY_KEY = 'fenzi-reminder-snooze-today';

function getTodayDateStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isSnoozedToday() {
  try {
    return wx.getStorageSync(SNOOZE_TODAY_KEY) === getTodayDateStr();
  } catch (e) {
    return false;
  }
}

function snoozeToday() {
  try {
    wx.setStorageSync(SNOOZE_TODAY_KEY, getTodayDateStr());
  } catch (e) { /* ignore */ }
}

function getNowStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const h = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d} ${h}:${min}`;
}

function parseReminderDateTime(reminderDate) {
  if (!reminderDate) return null;
  if (reminderDate.includes(' ')) return reminderDate;
  return `${reminderDate} 23:59`;
}

function dateStrToTimeFormat(dateStr) {
  if (!dateStr) return '';
  try {
    const normalized = dateStr.includes('T') ? dateStr : dateStr.replace(' ', 'T');
    const date = new Date(normalized);
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    const h = String(date.getHours()).padStart(2, '0');
    const min = String(date.getMinutes()).padStart(2, '0');
    return `${y}-${m}-${d} ${h}:${min}`;
  } catch (e) {
    return '';
  }
}

function getNotifiedSet() {
  try {
    return new Set(wx.getStorageSync(NOTIFIED_KEY) || []);
  } catch (e) {
    return new Set();
  }
}

function saveNotifiedSet(notifiedSet) {
  try {
    wx.setStorageSync(NOTIFIED_KEY, [...notifiedSet].slice(-200));
  } catch (e) { /* ignore */ }
}

function isDue(remindTimeStr, nowStr) {
  if (!remindTimeStr) return false;
  try {
    const rDate = new Date(remindTimeStr.replace(' ', 'T'));
    const nDate = new Date(nowStr.replace(' ', 'T'));
    if (!isNaN(rDate.getTime()) && !isNaN(nDate.getTime())) {
      return rDate <= nDate;
    }
  } catch (e) { /* fallback */ }
  return remindTimeStr <= nowStr;
}

async function getDueReminders() {
  const nowStr = getNowStr();

  let allMemos = [];
  let allRecords = [];
  
  try {
    allMemos = await getMemoList('待完成');
  } catch (e) {
    allMemos = memoStore.getStoredMemos();
  }
  
  try {
    allRecords = await getRecordList();
  } catch (e) {
    allRecords = recordStore.listRecords();
  }

  const dueMemos = allMemos.filter(m => {
    if (m.completed || !m.remindTime) return false;
    return isDue(m.remindTime, nowStr);
  });

  const dueRecords = allRecords.filter(r => {
    if (!r.needReminder || !r.reminderDate) return false;
    const reminderStr = parseReminderDateTime(r.reminderDate);
    return isDue(reminderStr, nowStr);
  });

  return { dueMemos, dueRecords };
}

async function checkAndShowReminders(forceCheck) {
  if (isSnoozedToday()) {
    return;
  }

  const now = new Date();
  const checkKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}-${String(now.getMinutes()).padStart(2, '0')}`;
  const lastCheck = wx.getStorageSync('fenzi-reminder-check') || '';
  
  if (!forceCheck && lastCheck === checkKey) {
    return;
  }

  const { dueMemos, dueRecords } = await getDueReminders();
  
  const total = dueMemos.length + dueRecords.length;
  if (total === 0) {
    return;
  }

  wx.setStorageSync('fenzi-reminder-check', checkKey);

  const notifiedSet = getNotifiedSet();
  const newDueMemos = dueMemos.filter(m => !notifiedSet.has(`memo_${m.id}`));
  const newDueRecords = dueRecords.filter(r => !notifiedSet.has(`gift_${r.id}`));

  newDueMemos.forEach(m => {
    notifiedSet.add(`memo_${m.id}`);
  });
  newDueRecords.forEach(r => {
    notifiedSet.add(`gift_${r.id}`);
  });
  saveNotifiedSet(notifiedSet);

  let content = '';
  if (dueMemos.length > 0) {
    content += `备忘提醒 (${dueMemos.length}条)：\n`;
    dueMemos.slice(0, 3).forEach(m => {
      content += `· ${m.title}\n`;
    });
    if (dueMemos.length > 3) content += `· 还有${dueMemos.length - 3}条...\n`;
  }
  if (dueRecords.length > 0) {
    if (content) content += '\n';
    content += `待回礼提醒 (${dueRecords.length}条)：\n`;
    dueRecords.slice(0, 3).forEach(r => {
      content += `· ${r.name} ${r.scene} ¥${r.amount}\n`;
    });
    if (dueRecords.length > 3) content += `· 还有${dueRecords.length - 3}条...\n`;
  }

  wx.showModal({
    title: '您有提醒待处理',
    content: content.trim(),
    confirmText: '查看',
    cancelText: '今日免扰',
    success: (res) => {
      if (res.confirm) {
        wx.navigateTo({ url: '/pages/reminder/index' });
      } else {
        snoozeToday();
      }
    }
  });
}

function startReminderTimer() {
  if (this._timer) return;
  this._timer = setInterval(() => {
    checkAndShowReminders();
  }, 60000);
}

function stopReminderTimer() {
  if (this._timer) {
    clearInterval(this._timer);
    this._timer = null;
  }
}

function requestSubscribeMessage(type, data) {
  if (typeof wx.requestSubscribeMessage !== 'function') return Promise.resolve('unsupported');

  return new Promise((resolve) => {
    wx.requestSubscribeMessage({
      tmplIds: [TEMPLATE_ID],
      success: (res) => {
        const status = res[TEMPLATE_ID];
        if (status === 'accept') {
          wx.setStorageSync(SUBSCRIBE_STATUS_KEY, 'accepted');
          wx.showToast({ title: '已开启消息提醒', icon: 'success', duration: 1500 });
          resolve('accepted');
        } else if (status === 'reject') {
          wx.setStorageSync(SUBSCRIBE_STATUS_KEY, 'rejected');
          showRejectGuide();
          resolve('rejected');
        } else {
          resolve(status);
        }
      },
      fail: (err) => {
        const errMsg = (err && err.errMsg) || '';
        if (errMsg.includes('reject') || errMsg.includes('denied') || errMsg.includes('30007') || errMsg.includes('30014')) {
          wx.setStorageSync(SUBSCRIBE_STATUS_KEY, 'rejected');
          showRejectGuide();
          resolve('rejected');
        } else {
          resolve('failed');
        }
      }
    });
  });
}

function showRejectGuide() {
  wx.showModal({
    title: '消息提醒未开启',
    content: '您已拒绝接收提醒通知，到期时将无法收到微信消息提醒。如需开启：\n\n1. 点击右上角「···」\n2. 选择「设置」\n3. 开启「订阅消息」\n\n应用内提醒仍会正常生效。',
    confirmText: '去设置',
    cancelText: '知道了',
    success: (res) => {
      if (res.confirm) {
        wx.openSetting();
      }
    }
  });
}

function getSubscribeStatus() {
  return wx.getStorageSync(SUBSCRIBE_STATUS_KEY) || 'unknown';
}

function sendSubscribeMessage(type, data) {
  const canCloud = typeof wx.cloud !== 'undefined' && wx.cloud.callFunction;
  if (!canCloud) return Promise.resolve(false);

  const messageData = getReminderMessageData(type, data);

  return new Promise((resolve) => {
    wx.cloud.callFunction({
      name: 'sendReminder',
      data: {
        action: 'sendReminder',
        templateId: TEMPLATE_ID,
        page: 'pages/reminder/index',
        data: messageData
      },
      success: (res) => {
        const result = res.result || {};
        if (!result.success) {
          console.error('[sendSubscribeMessage] 云函数返回失败:', result.errMsg);
        }
        resolve(!!result.success);
      },
      fail: (err) => {
        console.error('[sendSubscribeMessage] 云函数调用失败:', err);
        resolve(false);
      }
    });
  });
}

function getReminderMessageData(type, data) {
  if (type === 'memo') {
    return {
      time9: { value: dateStrToTimeFormat(data.remindTime) || dateStrToTimeFormat(getNowStr()) },
      thing10: { value: truncate(data.title || '备忘提醒', 20) },
      thing2: { value: truncate(data.remark || '请及时处理', 20) }
    };
  }
  return {
    time9: { value: dateStrToTimeFormat(data.reminderDate) || dateStrToTimeFormat(getNowStr()) },
    thing10: { value: truncate(`给${data.name || '某人'}回礼`, 20) },
    thing2: { value: truncate(`${data.scene || '人情'} ¥${data.amount || '0'}`, 20) }
  };
}

function truncate(str, maxLen) {
  if (!str) return '';
  return str.length > maxLen ? str.slice(0, maxLen - 1) + '…' : str;
}

module.exports = {
  checkAndShowReminders,
  getDueReminders,
  getReminderMessageData,
  getSubscribeStatus,
  parseReminderDateTime,
  requestSubscribeMessage,
  sendSubscribeMessage,
  startReminderTimer,
  stopReminderTimer
};
