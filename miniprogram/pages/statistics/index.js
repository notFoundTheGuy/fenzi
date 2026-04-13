const {
  getStatistics
} = require('../../utils/record-service');
const {
  hideLoading,
  info,
  showLoading
} = require('../../utils/feedback');

Page({
  data: {
    timeOptions: ['本月', '本年', '全部'],
    currentTime: '本年',
    statData: {
      net: '+0.00',
      expense: '0.00',
      income: '0.00',
      expenseCompact: '0.00',
      incomeCompact: '0.00',
      netAmount: '0.00',
      netCompact: '0.00',
      netValue: 0
    },
    sceneStats: []
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({
        selected: 2
      });
    }

    this.refreshStats();
  },

  switchTime(e) {
    this.setData({
      currentTime: e.currentTarget.dataset.time
    });
    this.refreshStats();
  },

  onTimeChange(e) {
    this.setData({
      currentTime: e.detail.value
    });
    this.refreshStats();
  },

  async refreshStats() {
    try {
      showLoading('统计中...');
      const currentTime = this.data.currentTime;
      const { overview, sceneStats } = await getStatistics(currentTime);

      this.setData({
        statData: overview,
        sceneStats
      });
    } catch (error) {
      info('统计加载失败');
    } finally {
      hideLoading();
    }
  },

  goToSceneDetail(e) {
    info(`${e.currentTarget.dataset.scene} 明细可在列表中查看`);
  },

  exportReport() {
    wx.showModal({
      title: '导出报表',
      content: '导出 Excel 报表仍保留为会员能力，当前已支持批量导入和统计查看。',
      showCancel: false
    });
  },

  onShareAppMessage() {
    return {
      title: '随礼不翻车｜收支统计更清晰',
      path: '/pages/index/index'
    };
  },

  onShareTimeline() {
    return {
      title: '随礼不翻车｜收支统计更清晰',
      query: ''
    };
  }
});
