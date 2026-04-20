const {
  getDashboardData,
  getGiftReminderRecords,
  getRecordList,
  getMemoList,
  resetCloudMode
} = require('../../utils/record-service');
const {
  info
} = require('../../utils/feedback');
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
    overviewLoading: false,
    reminders: {
      count: 0,
      total: '0.00',
      names: []
    },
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

    resetCloudMode();
    this.refreshPageData();
    await reminderManager.checkAndShowReminders(true);
    reminderManager.startReminderTimer();
  },

  onHide() {
    reminderManager.stopReminderTimer();
  },

  async refreshPageData() {
    try {
      this.setData({ overviewLoading: true });

      const data = await getDashboardData();
      let reminderSummary = data && data.reminders ? data.reminders : {
        count: 0,
        total: '0.00',
        names: []
      };

      try {
        const reminderRecords = await getGiftReminderRecords();
        reminderSummary = {
          count: (reminderRecords || []).length,
          total: formatAmount((reminderRecords || []).reduce((sum, item) => sum + Number(item.amount || 0), 0)),
          names: (reminderRecords || []).slice(0, 3).map((item) => String(item.name || '').slice(0, 1))
        };
      } catch (e) {
        // Fall back to dashboard summary when list retrieval fails.
      }

      let memoPendingCount = 0;
      try {
        const allMemos = await getMemoList('待完成');
        memoPendingCount = (allMemos || []).filter(m => !m.completed).length;
      } catch (e) {
        memoPendingCount = 0;
      }

      this.setData({
        ...data,
        reminders: reminderSummary,
        memoPendingCount,
        overviewLoading: false
      });

      this.loadLastYearRecordsAsync();
    } catch (error) {
      console.error('refreshPageData error:', error);
      this.setData({ overviewLoading: false });
      info('加载失败，请稍后重试');
    }
  },

  async loadLastYearRecordsAsync() {
    try {
      const now = new Date();
      const currentMonth = now.getMonth() + 1;
      const currentDay = now.getDate();
      const currentYear = now.getFullYear();

      const dates = [];
      for (let i = 1; i <= 3; i++) {
        const year = currentYear - i;
        const monthStr = String(currentMonth).padStart(2, '0');
        const dayStr = String(currentDay).padStart(2, '0');
        dates.push(`${year}-${monthStr}-${dayStr}`);
      }

      const records = await getRecordList({ dates }, { fetchAll: false, limit: 10 });
      const data = records.data || [];

      const lastYearRecords = data.filter(r => r.date).slice(0, 3).map(r => ({
        ...r,
        amount: formatAmount(r.amount),
        yearsAgo: currentYear - parseInt(r.date.split('-')[0])
      }));

      this.setData({
        lastYearRecords,
        lastYearVisible: lastYearRecords.length > 0
      });
    } catch (e) {
      console.error('Load last year records failed:', e);
    }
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
