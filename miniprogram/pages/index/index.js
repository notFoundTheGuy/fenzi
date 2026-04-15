const {
  getDashboardData,
  getRecordList,
  getMemoList
} = require('../../utils/record-service');
const {
  hideLoading,
  info,
  showLoading
} = require('../../utils/feedback');
const memoStore = require('../../utils/memo-store');
const recordStore = require('../../utils/record-store');
const reminderManager = require('../../utils/reminder-manager');
const { formatAmount } = recordStore;

Page({
  data: {
    overview: {
      expense: '0.00',
      income: '0.00',
      expenseCompact: '0.00',
      incomeCompact: '0.00',
      netAmount: '0.00',
      netCompact: '0.00',
      net: '+0.00',
      netValue: 0
    },
    reminders: {
      count: 0,
      total: '0.00',
      names: []
    },
    recentRecords: [],
    lastYearRecords: [],
    lastYearVisible: false,
    memoPendingCount: 0
  },

  async onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({
        selected: 0
      });
    }

    this.refreshPageData();
    await reminderManager.checkAndShowReminders(true);
    reminderManager.startReminderTimer();
  },

  onHide() {
    reminderManager.stopReminderTimer();
  },

  async refreshPageData() {
    try {
      showLoading('加载中...');
      const data = await getDashboardData();
      const lastYearRecords = await this.getLastYearRecords();
      
      // 从云端获取待完成备忘数量
      let memoPendingCount = 0;
      try {
        const allMemos = await getMemoList('待完成');
        memoPendingCount = (allMemos || []).filter(m => !m.completed).length;
      } catch (e) {
        memoPendingCount = memoStore.getPendingMemoCount();
      }

      this.setData({
        ...data,
        lastYearRecords,
        lastYearVisible: lastYearRecords.length > 0,
        memoPendingCount
      });
    } catch (error) {
      info('加载失败，请稍后重试');
    } finally {
      hideLoading();
    }
  },

  async getLastYearRecords() {
    const now = new Date();
    const currentMonth = now.getMonth() + 1;
    const currentDay = now.getDate();
    const currentYear = now.getFullYear();

    let allRecords;
    try {
      allRecords = await getRecordList();
    } catch (e) {
      allRecords = recordStore.listRecords();
    }

    if (!Array.isArray(allRecords)) {
      allRecords = recordStore.listRecords();
    }

    return allRecords.filter(r => {
      if (!r.date) return false;
      const parts = r.date.split('-');
      if (parts.length !== 3) return false;
      const year = parseInt(parts[0]);
      const month = parseInt(parts[1]);
      const day = parseInt(parts[2]);
      if (month !== currentMonth || day !== currentDay) return false;
      const yearsAgo = currentYear - year;
      return yearsAgo >= 1 && yearsAgo <= 3;
    }).slice(0, 3).map(r => ({
      ...r,
      amount: formatAmount(r.amount),
      yearsAgo: currentYear - parseInt(r.date.split('-')[0])
    }));
  },

  dismissLastYear() {
    this.setData({ lastYearVisible: false });
  },

  goToLastYear() {
    wx.navigateTo({ url: '/pages/lastyear/index' });
  },

  goToStatistics() {
    wx.switchTab({
      url: '/pages/statistics/index'
    });
  },

  goToGiftReminders() {
    wx.navigateTo({ url: '/pages/reminder/index' });
  },

  goToMemoPage() {
    wx.navigateTo({ url: '/pages/memo/index' });
  },

  goToList() {
    wx.switchTab({
      url: '/pages/list/index'
    });
  },

  goToDetail(e) {
    wx.navigateTo({
      url: `/pages/add/index?id=${e.currentTarget.dataset.id}`
    });
  },

  goToAdd() {
    wx.navigateTo({
      url: '/pages/add/index'
    });
  },

  goToLuckyday() {
    wx.navigateTo({ url: '/pages/luckyday/index' });
  },

  goToFortune() {
    wx.navigateTo({ url: '/pages/fortune/index' });
  },

  onShareAppMessage() {
    return {
      title: '随礼不翻车｜人情往来记账助手',
      path: '/pages/index/index'
    };
  },

  onShareTimeline() {
    return {
      title: '随礼不翻车｜人情往来记账助手',
      query: ''
    };
  }
});
