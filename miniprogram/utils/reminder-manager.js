const memoStore = require('./memo-store');
const recordStore = require('./record-store');

const TEMPLATE_ID = 'xSsL8Xa6TWLHz9aQQhD9paFM4tJ2QAvSWHNyNAnG8NU';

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

function getDueReminders() {
  const nowStr = getNowStr();

  const dueMemos = memoStore.getStoredMemos().filter(m => {
    if (m.completed || !m.remindTime) return false;
    return m.remindTime <= nowStr;
  });

  const dueRecords = recordStore.listRecords().filter(r => {
    if (!r.needReminder || !r.reminderDate) return false;
    const reminderStr = parseReminderDateTime(r.reminderDate);
    return reminderStr <= nowStr;
  });

  return { dueMemos, dueRecords };
}

function checkAndShowReminders() {
  const now = new Date();
  const checkKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}-${String(now.getMinutes()).padStart(2, '0')}`;
  const lastCheck = wx.getStorageSync('fenzi-reminder-check') || '';
  if (lastCheck === checkKey) return;

  const { dueMemos, dueRecords } = getDueReminders();
  const total = dueMemos.length + dueRecords.length;
  if (total === 0) return;

  wx.setStorageSync('fenzi-reminder-check', checkKey);

  let content = '';
  if (dueMemos.length > 0) {
    content += `备忘提醒(${dueMemos.length}条)：\n`;
    dueMemos.slice(0, 3).forEach(m => {
      content += `· ${m.title}\n`;
    });
    if (dueMemos.length > 3) content += `· 还有${dueMemos.length - 3}条...\n`;
  }
  if (dueRecords.length > 0) {
    if (content) content += '\n';
    content += `待回礼提醒(${dueRecords.length}条)：\n`;
    dueRecords.slice(0, 3).forEach(r => {
      content += `· ${r.name} ${r.scene} ¥${r.amount}\n`;
    });
    if (dueRecords.length > 3) content += `· 还有${dueRecords.length - 3}条...\n`;
  }

  wx.showModal({
    title: '您有提醒待处理',
    content: content.trim(),
    confirmText: '查看',
    cancelText: '稍后',
    success: (res) => {
      if (res.confirm) {
        wx.navigateTo({ url: '/pages/reminder/index' });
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

function requestSubscribeMessage() {
  if (typeof wx.requestSubscribeMessage !== 'function') return Promise.resolve(false);

  return new Promise((resolve) => {
    wx.requestSubscribeMessage({
      tmplIds: [TEMPLATE_ID],
      success: (res) => {
        const subscribed = res[TEMPLATE_ID] === 'accept';
        resolve(subscribed);
      },
      fail: () => {
        resolve(false);
      }
    });
  });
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
        resolve(!!result.success);
      },
      fail: () => {
        resolve(false);
      }
    });
  });
}

function getReminderMessageData(type, data) {
  if (type === 'memo') {
    return {
      time9: { value: data.remindTime || '' },
      thing10: { value: truncate(data.title || '备忘提醒', 20) },
      thing2: { value: truncate(data.remark || '请及时处理', 20) }
    };
  }
  return {
    time9: { value: data.reminderDate || '' },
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
  parseReminderDateTime,
  requestSubscribeMessage,
  sendSubscribeMessage,
  startReminderTimer,
  stopReminderTimer
};
