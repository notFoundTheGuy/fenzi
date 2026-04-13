const {
  getDashboardData
} = require('../../utils/record-service');
const {
  hideLoading,
  info,
  showLoading
} = require('../../utils/feedback');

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
    recentRecords: []
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({
        selected: 0
      });
    }

    this.refreshPageData();
  },

  async refreshPageData() {
    try {
      showLoading('加载中...');
      const data = await getDashboardData();
      this.setData(data);
    } catch (error) {
      info('首页数据加载失败');
    } finally {
      hideLoading();
    }
  },

  goToStatistics() {
    wx.switchTab({
      url: '/pages/statistics/index'
    });
  },

  goToReminders() {
    info('待回礼提醒功能即将上线');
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
