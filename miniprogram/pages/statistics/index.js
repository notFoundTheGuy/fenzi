const {
  getStatistics,
  resetCloudMode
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
    customStartDate: '',
    customEndDate: '',
    showCustomPicker: false,
    customRangeDisplay: '',
    statsLoading: false,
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

  _statsRequestId: 0,

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({
        selected: 2
      });
    }

    resetCloudMode();
    this.refreshStats(this.data.currentTime);
  },

  switchTime(e) {
    const selectedTime = e.currentTarget.dataset.time;
    this.setData({
      currentTime: selectedTime,
      showCustomPicker: false,
      customRangeDisplay: ''
    });
    this.refreshStats(selectedTime);
  },

  openCustomPicker() {
    this.setData({ showCustomPicker: true });
  },

  closeCustomPicker() {
    this.setData({ showCustomPicker: false });
  },

  onStartDateChange(e) {
    this.setData({ customStartDate: e.detail.value });
  },

  onEndDateChange(e) {
    this.setData({ customEndDate: e.detail.value });
  },

  applyCustomRange() {
    const { customStartDate, customEndDate } = this.data;
    if (!customStartDate || !customEndDate) {
      info('请选择起止日期');
      return;
    }
    if (customStartDate > customEndDate) {
      info('开始日期不能晚于结束日期');
      return;
    }
    const customTime = `${customStartDate}~${customEndDate}`;
    this.setData({
      currentTime: customTime,
      customRangeDisplay: `${customStartDate} 至 ${customEndDate}`,
      showCustomPicker: false
    });
    this.refreshStats(customTime);
  },

  async refreshStats(time) {
    const queryTime = time || this.data.currentTime || '本年';
    const requestId = ++this._statsRequestId;

    if (queryTime !== this.data.currentTime) {
      this.setData({ currentTime: queryTime });
    }

    try {
      this.setData({ statsLoading: true });
      const { overview, sceneStats } = await getStatistics(queryTime);

      if (requestId !== this._statsRequestId) {
        return;
      }

      this.setData({
        statData: overview,
        sceneStats,
        statsLoading: false
      });
    } catch (error) {
      if (requestId !== this._statsRequestId) {
        return;
      }
      this.setData({ statsLoading: false });
      info('统计加载失败');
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
