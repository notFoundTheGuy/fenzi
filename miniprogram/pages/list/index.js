const {
  formatAmount
} = require('../../utils/record-store');
const {
  deleteRecord,
  getRecordList
} = require('../../utils/record-service');
const {
  hideLoading,
  info,
  showLoading,
  success
} = require('../../utils/feedback');

Page({
  data: {
    typeOptions: ['全部', '随礼', '收礼'],
    sceneOptions: ['全部', '结婚', '生子', '乔迁', '寿宴', '升学', '生日', '其他'],
    timeOptions: ['全部', '本月', '本年'],
    currentType: '全部',
    currentScene: '全部',
    currentTime: '全部',
    searchKeyword: '',
    fetchedRecords: [],
    records: [],
    actionWidth: 124,
    touchStartX: 0,
    touchIndex: -1,
    refreshing: false
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({
        selected: 1
      });
    }

    this.refreshRecords({ withLoading: true });
  },

  onTabItemTap() {
    this.refreshRecords({ withLoading: true });
  },

  onPullDownRefresh() {
    this.refreshRecords({
      withLoading: false,
      stopPullDown: true
    });
  },

  onTypeChange(e) {
    this.setData({
      currentType: this.data.typeOptions[e.detail.value]
    });
    this.refreshRecords({ withLoading: true });
  },

  onSceneChange(e) {
    this.setData({
      currentScene: this.data.sceneOptions[e.detail.value]
    });
    this.refreshRecords({ withLoading: true });
  },

  onTimeChange(e) {
    this.setData({
      currentTime: this.data.timeOptions[e.detail.value]
    });
    this.refreshRecords({ withLoading: true });
  },

  clearType() {
    if (this.data.currentType === '全部') {
      return;
    }
    this.setData({
      currentType: '全部'
    });
    this.refreshRecords({ withLoading: true });
  },

  clearScene() {
    if (this.data.currentScene === '全部') {
      return;
    }
    this.setData({
      currentScene: '全部'
    });
    this.refreshRecords({ withLoading: true });
  },

  clearTime() {
    if (this.data.currentTime === '全部') {
      return;
    }
    this.setData({
      currentTime: '全部'
    });
    this.refreshRecords({ withLoading: true });
  },

  onSearchInput(e) {
    this.setData({
      searchKeyword: e.detail.value || ''
    });
    this.applySearchFilter();
  },

  clearSearch() {
    this.setData({
      searchKeyword: ''
    });
    this.applySearchFilter();
  },

  applySearchFilter() {
    const keyword = String(this.data.searchKeyword || '').trim().toLowerCase();
    const sourceRecords = this.data.fetchedRecords || [];
    const filteredRecords = keyword
      ? sourceRecords.filter((item) => {
          const keywordFields = [
            item.name,
            item.scene,
            item.remark,
            item.date,
            item.type === 'expense' ? '随礼' : '收礼',
            item.amount
          ];
          return keywordFields.some((field) => String(field || '').toLowerCase().includes(keyword));
        })
      : sourceRecords;

    this.setData({
      records: filteredRecords.map((item) => ({
        ...item,
        amount: formatAmount(item.amount),
        offsetX: 0
      }))
    });
  },

  async refreshRecords(options = {}) {
    const { withLoading = false, stopPullDown = false } = options;

    if (this.data.refreshing) {
      if (stopPullDown) {
        wx.stopPullDownRefresh();
      }
      return;
    }

    this.setData({ refreshing: true });

    if (withLoading) {
      showLoading('刷新中...');
    }

    try {
      const records = await getRecordList({
        type: this.data.currentType,
        scene: this.data.currentScene,
        time: this.data.currentTime
      });

      this.setData({
        fetchedRecords: records
      });
      this.applySearchFilter();
    } catch (error) {
      info('记录加载失败');
    } finally {
      if (withLoading) {
        hideLoading();
      }
      if (stopPullDown) {
        wx.stopPullDownRefresh();
      }
      this.setData({ refreshing: false });
    }
  },

  goToAdd() {
    wx.navigateTo({
      url: '/pages/add/index?from=list'
    });
  },

  goToDetail(e) {
    if (this.data.records.some((item) => Number(item.offsetX || 0) !== 0)) {
      this.closeAllActions();
      return;
    }

    wx.navigateTo({
      url: `/pages/add/index?id=${e.currentTarget.dataset.id}&from=list`
    });
  },

  editRecord(e) {
    this.closeAllActions();
    wx.navigateTo({
      url: `/pages/add/index?id=${e.currentTarget.dataset.id}&from=list`
    });
  },

  deleteRecord(e) {
    const id = e.currentTarget.dataset.id;
    this.closeAllActions();

    wx.showModal({
      title: '提示',
      content: '确定要删除这条记录吗？',
      success: async (res) => {
        if (!res.confirm) {
          return;
        }

        try {
          await deleteRecord(id);
          await this.refreshRecords();
        } catch (error) {
          wx.showToast({
            title: '删除失败，请重试',
            icon: 'none'
          });
          return;
        }

        success('删除成功');
      }
    });
  },

  onItemTouchStart(e) {
    this.setData({
      touchStartX: e.touches[0].clientX,
      touchIndex: Number(e.currentTarget.dataset.index)
    });
  },

  onItemTouchMove(e) {
    const index = Number(e.currentTarget.dataset.index);
    if (index !== this.data.touchIndex) {
      return;
    }

    const deltaX = e.touches[0].clientX - this.data.touchStartX;
    const nextOffset = Math.min(0, Math.max(-this.data.actionWidth, deltaX));
    const records = [...this.data.records];

    records.forEach((item, currentIndex) => {
      records[currentIndex] = {
        ...item,
        offsetX: currentIndex === index ? nextOffset : 0
      };
    });

    this.setData({
      records
    });
  },

  onItemTouchEnd(e) {
    const index = Number(e.currentTarget.dataset.index);
    const records = [...this.data.records];
    const currentOffset = Number(records[index].offsetX || 0);
    const shouldOpen = Math.abs(currentOffset) > this.data.actionWidth / 2;

    records[index] = {
      ...records[index],
      offsetX: shouldOpen ? -this.data.actionWidth : 0
    };

    this.setData({
      records,
      touchIndex: -1
    });
  },

  closeAllActions() {
    this.setData({
      records: this.data.records.map((item) => ({
        ...item,
        offsetX: 0
      }))
    });
  },

  onShareAppMessage() {
    return {
      title: '随礼不翻车｜礼金往来一目了然',
      path: '/pages/index/index'
    };
  },

  onShareTimeline() {
    return {
      title: '随礼不翻车｜礼金往来一目了然',
      query: ''
    };
  }
});
