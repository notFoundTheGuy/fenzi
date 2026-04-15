const recordStore = require('../../utils/record-store');
const recordService = require('../../utils/record-service');
const reminderManager = require('../../utils/reminder-manager');
const { formatAmount } = recordStore;

Page({
  data: {
    currentTab: 'gift',
    giftReminders: [],
    memoReminders: [],
    giftCount: 0,
    memoCount: 0
  },

  onShow() {
    this.refreshData();
  },

  async refreshData() {
    const nowStr = reminderManager.parseReminderDateTime(
      `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')} ${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}`
    ) || '';

    let allRecords;
    try {
      allRecords = await recordService.getRecordList();
    } catch (e) {
      allRecords = recordStore.listRecords();
    }
    if (!Array.isArray(allRecords)) {
      allRecords = recordStore.listRecords();
    }

    let allMemos;
    try {
      allMemos = await recordService.getMemoList('待完成');
    } catch (e) {
      const memoStore = require('../../utils/memo-store');
      allMemos = memoStore.listMemos('待完成');
    }
    if (!Array.isArray(allMemos)) {
      const memoStore = require('../../utils/memo-store');
      allMemos = memoStore.listMemos('待完成');
    }

    const records = allRecords.filter(r => r.needReminder && r.reminderDate);
    const memos = allMemos.filter(m => m.remindTime);

    const giftReminders = records.map(r => {
      const reminderStr = reminderManager.parseReminderDateTime(r.reminderDate) || '';
      const isOverdue = reminderStr <= nowStr;
      let daysLeft = 0;
      try {
        daysLeft = Math.ceil((new Date(reminderStr.replace(' ', 'T')).getTime() - Date.now()) / (86400000));
      } catch (e) { /* ignore */ }
      return {
        ...r,
        amount: formatAmount(r.amount),
        reminderDisplay: r.reminderDate,
        isOverdue,
        daysLeft,
        daysText: isOverdue ? '已过期' : (daysLeft === 0 ? '今天' : `${daysLeft}天后`)
      };
    }).sort((a, b) => {
      if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
      return (a.reminderDate || '').localeCompare(b.reminderDate);
    });

    const memoReminders = memos.map(m => {
      const isOverdue = m.remindTime <= nowStr;
      let daysLeft = 0;
      try {
        daysLeft = Math.ceil((new Date(m.remindTime.replace(' ', 'T')).getTime() - Date.now()) / (86400000));
      } catch (e) { /* ignore */ }
      return {
        ...m,
        isOverdue,
        daysLeft,
        daysText: isOverdue ? '已过期' : (daysLeft === 0 ? '今天' : `${daysLeft}天后`)
      };
    }).sort((a, b) => {
      if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
      return (a.remindTime || '').localeCompare(b.remindTime);
    });

    this.setData({
      giftReminders,
      memoReminders,
      giftCount: giftReminders.length,
      memoCount: memoReminders.length
    });
  },

  switchTab(e) {
    this.setData({ currentTab: e.currentTarget.dataset.tab });
  },

  goToRecord(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/pages/add/index?id=${id}` });
  },

  goToMemo(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/pages/memo/edit?id=${id}` });
  },

  createMemoFromRecord(e) {
    const { name } = e.currentTarget.dataset;
    const title = encodeURIComponent(`给${name}回礼`);
    wx.navigateTo({ url: `/pages/memo/edit?title=${title}` });
  },

  goToAddMemo() {
    wx.navigateTo({ url: '/pages/memo/edit' });
  },

  async dismissGiftReminder(e) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({
      title: '关闭提醒',
      content: '确认关闭该回礼提醒？关闭后可在编辑记录时重新开启。',
      confirmText: '关闭提醒',
      confirmColor: '#F56C6C',
      success: async (res) => {
        if (!res.confirm) return;
        try {
          // 先从云端获取完整记录
          const { getRecordDetail } = require('../../utils/record-service');
          const record = await getRecordDetail(id);
          
          // 更新 needReminder 和 reminderDate
          await recordService.saveRecord({
            ...record,
            needReminder: false,
            reminderDate: ''
          });
          
          wx.showToast({ title: '已关闭提醒', icon: 'success' });
          this.refreshData();
        } catch (err) {
          console.error('关闭提醒失败:', err);
          wx.showToast({ title: '操作失败', icon: 'none' });
        }
      }
    });
  },

  async completeMemoReminder(e) {
    const id = e.currentTarget.dataset.id;
    try {
      await recordService.toggleMemoComplete(id);
      wx.showToast({ title: '已完成', icon: 'success' });
      this.refreshData();
    } catch (err) {
      wx.showToast({ title: '操作失败', icon: 'none' });
    }
  },

  onShareAppMessage() {
    return {
      title: '随礼备忘不遗漏｜人情往来记账助手',
      path: '/pages/index/index'
    };
  }
});
