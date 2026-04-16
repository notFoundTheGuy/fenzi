const recordStore = require('../../utils/record-store');
const { formatAmount } = recordStore;
const { getRecordList } = require('../../utils/record-service');
const { showLoading, hideLoading, info } = require('../../utils/feedback');

Page({
  data: {
    records: [],
    todayLabel: '',
    loading: true
  },

  onLoad() {
    const now = new Date();
    const month = `${now.getMonth() + 1}`.padStart(2, '0');
    const day = `${now.getDate()}`.padStart(2, '0');
    this.setData({
      todayLabel: `${month}月${day}日`
    });
    this.loadLastYearRecords();
  },

  async loadLastYearRecords() {
    showLoading('加载中...');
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

      const result = await getRecordList({ dates }, { offset: 0, limit: 100, fetchAll: false });
      const data = result.data || [];

      const matched = data.filter(r => {
        if (!r.date) return false;
        const parts = r.date.split('-');
        if (parts.length !== 3) return false;
        const month = parseInt(parts[1]);
        const day = parseInt(parts[2]);
        if (month !== currentMonth || day !== currentDay) return false;
        const year = parseInt(parts[0]);
        const yearsAgo = currentYear - year;
        return yearsAgo >= 1 && yearsAgo <= 3;
      });

      const formatted = matched.map(r => ({
        ...r,
        amount: formatAmount(r.amount),
        yearsAgo: currentYear - parseInt(r.date.split('-')[0])
      })).sort((a, b) => a.yearsAgo - b.yearsAgo);

      this.setData({ records: formatted, loading: false });
    } catch (e) {
      console.error('Load last year records failed:', e);
      this.setData({ records: [], loading: false });
      info('加载失败，请稍后重试');
    } finally {
      hideLoading();
    }
  },

  goToDetail(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/pages/add/index?id=${id}` });
  },

  addMemo(e) {
    const name = e.currentTarget.dataset.name;
    wx.navigateTo({
      url: `/pages/memo/edit?title=${encodeURIComponent('给' + name + '回礼')}`
    });
  },

  goToAdd() {
    wx.navigateTo({ url: '/pages/add/index' });
  },

  onShareAppMessage() {
    return {
      title: '去年今天你随了多少礼？用人情记查看往年记录',
      path: '/pages/index/index'
    };
  }
});
