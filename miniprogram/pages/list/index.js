const {
  formatAmount
} = require('../../utils/record-store');
const {
  batchDeleteRecords,
  deleteRecord,
  exportAllRecords,
  getRecordList,
  resetCloudMode
} = require('../../utils/record-service');
const {
  hideLoading,
  info,
  showLoading,
  success
} = require('../../utils/feedback');
const XLSX = require('../../utils/xlsx.mini.min');

const PAGE_SIZE = 30;
const PAGE_SIZE_OPTIONS = [20, 30, 50, 100];

Page({
  data: {
    typeOptions: ['全部', '随礼', '收礼'],
    sceneOptions: ['全部', '结婚', '生子', '乔迁', '寿宴', '升学', '生日', '其他'],
    timeOptions: ['全部', '本月', '本年'],
    currentType: '全部',
    currentScene: '全部',
    currentTime: '全部',
    searchKeyword: '',
    totalCount: 0,
    displayRecords: [],
    currentPage: 0,
    totalPages: 0,
    pageSize: PAGE_SIZE,
    pageSizeIndex: 1,
    pageSizeOptions: PAGE_SIZE_OPTIONS,
    showPageSizePicker: false,
    actionWidth: 124,
    touchStartX: 0,
    touchIndex: -1,
    refreshing: false,
    isExporting: false,
    batchMode: false,
    selectedIds: {},
    selectedCount: 0
  },

  _currentFilters: {},

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({
        selected: 1
      });
    }

    resetCloudMode();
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
    if (this.data.currentType === '全部') return;
    this.setData({ currentType: '全部' });
    this.refreshRecords({ withLoading: true });
  },

  clearScene() {
    if (this.data.currentScene === '全部') return;
    this.setData({ currentScene: '全部' });
    this.refreshRecords({ withLoading: true });
  },

  clearTime() {
    if (this.data.currentTime === '全部') return;
    this.setData({ currentTime: '全部' });
    this.refreshRecords({ withLoading: true });
  },

  onSearchInput(e) {
    this.setData({
      searchKeyword: e.detail.value || ''
    });
  },

  triggerSearch() {
    this.refreshRecords({ withLoading: true });
  },

  clearSearch() {
    this.setData({ searchKeyword: '' });
    this.refreshRecords({ withLoading: true });
  },

  togglePageSizePicker() {
    this.setData({
      showPageSizePicker: !this.data.showPageSizePicker
    });
  },

  onPageSizeTap(e) {
    const index = Number(e.currentTarget.dataset.index);
    const pageSize = PAGE_SIZE_OPTIONS[index];
    this.setData({
      pageSizeIndex: index,
      pageSize,
      showPageSizePicker: false
    });
    this.refreshRecords({ withLoading: true });
  },

  loadPrevPage() {
    if (this.data.currentPage <= 0) return;
    this._loadAndDisplayPage(this.data.currentPage - 1);
  },

  loadNextPage() {
    if (this.data.currentPage >= this.data.totalPages - 1) return;
    this._loadAndDisplayPage(this.data.currentPage + 1);
  },

  async _loadAndDisplayPage(page) {
    showLoading('加载中...');

    try {
      const filters = this._currentFilters;
      const offset = page * this.data.pageSize;
      const limit = this.data.pageSize;
      const result = await getRecordList(filters, { offset, limit, fetchAll: false });
      const data = (result && result.data) || [];
      const displayRecords = data.map((item) => ({
        ...item,
        amount: formatAmount(item.amount),
        offsetX: 0
      }));

      this.setData({
        currentPage: page,
        displayRecords
      });

      wx.pageScrollTo({ scrollTop: 0, duration: 200 });
    } catch (error) {
      info('加载失败，请重试');
    } finally {
      hideLoading();
    }
  },

  async refreshRecords(options = {}) {
    const { withLoading = false, stopPullDown = false } = options;

    if (this.data.refreshing) {
      if (stopPullDown) wx.stopPullDownRefresh();
      return;
    }

    this.setData({ refreshing: true });

    if (withLoading) showLoading('刷新中...');

    try {
      const filters = {
        type: this.data.currentType,
        scene: this.data.currentScene,
        time: this.data.currentTime,
        keyword: String(this.data.searchKeyword || '').trim()
      };

      this._currentFilters = filters;

      const offset = 0;
      const limit = this.data.pageSize;
      const result = await getRecordList(filters, { offset, limit, fetchAll: false });
      const data = (result && result.data) || [];
      const totalCount = (result && result.total) || 0;
      const totalPages = Math.max(1, Math.ceil(totalCount / this.data.pageSize));

      const displayRecords = data.map((item) => ({
        ...item,
        amount: formatAmount(item.amount),
        offsetX: 0
      }));

      this.setData({
        totalCount,
        displayRecords,
        currentPage: 0,
        totalPages
      });
    } catch (error) {
      console.error('refreshRecords error:', error);
      info('记录加载失败');
    } finally {
      if (withLoading) hideLoading();
      if (stopPullDown) wx.stopPullDownRefresh();
      this.setData({ refreshing: false });
    }
  },

  goToAdd() {
    wx.navigateTo({ url: '/pages/add/index?from=list' });
  },

  goToDetail(e) {
    if (this.data.batchMode) return;
    if (this._hasOpenActions()) {
      this.closeAllActions();
      return;
    }
    wx.navigateTo({ url: `/pages/add/index?id=${e.currentTarget.dataset.id}&from=list` });
  },

  editRecord(e) {
    this.closeAllActions();
    wx.navigateTo({ url: `/pages/add/index?id=${e.currentTarget.dataset.id}&from=list` });
  },

  deleteRecord(e) {
    const id = e.currentTarget.dataset.id;
    this.closeAllActions();

    wx.showModal({
      title: '提示',
      content: '确定要删除这条记录吗？',
      success: async (res) => {
        if (!res.confirm) return;
        try {
          await deleteRecord(id);
          this.refreshRecords({ withLoading: false });
        } catch (error) {
          wx.showToast({ title: '删除失败，请重试', icon: 'none' });
          return;
        }
        success('删除成功');
      }
    });
  },

  onItemTouchStart(e) {
    if (this.data.batchMode) return;
    this.setData({
      touchStartX: e.touches[0].clientX,
      touchIndex: Number(e.currentTarget.dataset.index)
    });
    this._openActionIndex = -1;
  },

  onItemTouchMove(e) {
    if (this.data.batchMode) return;
    const index = Number(e.currentTarget.dataset.index);
    if (index !== this.data.touchIndex) return;

    const deltaX = e.touches[0].clientX - this.data.touchStartX;
    const nextOffset = Math.min(0, Math.max(-this.data.actionWidth, deltaX));

    const updates = {};
    const records = this.data.displayRecords;
    for (let i = 0; i < records.length; i++) {
      const targetOffset = i === index ? nextOffset : 0;
      if (records[i].offsetX !== targetOffset) {
        updates[`displayRecords[${i}].offsetX`] = targetOffset;
      }
    }

    if (Object.keys(updates).length > 0) {
      this.setData(updates);
    }
  },

  onItemTouchEnd(e) {
    if (this.data.batchMode) return;
    const index = Number(e.currentTarget.dataset.index);
    const currentOffset = Number(this.data.displayRecords[index].offsetX || 0);
    const shouldOpen = Math.abs(currentOffset) > this.data.actionWidth / 2;
    const finalOffset = shouldOpen ? -this.data.actionWidth : 0;

    this._openActionIndex = shouldOpen ? index : -1;
    this.setData({
      [`displayRecords[${index}].offsetX`]: finalOffset,
      touchIndex: -1
    });
  },

  _hasOpenActions() {
    return this._openActionIndex >= 0;
  },

  closeAllActions() {
    if (!this._hasOpenActions()) return;
    const updates = {};
    const records = this.data.displayRecords;
    for (let i = 0; i < records.length; i++) {
      if (records[i].offsetX !== 0) {
        updates[`displayRecords[${i}].offsetX`] = 0;
      }
    }
    if (Object.keys(updates).length > 0) {
      this.setData(updates);
    }
    this._openActionIndex = -1;
  },

  enterBatchMode() {
    this.closeAllActions();
    this.setData({ batchMode: true, selectedIds: {}, selectedCount: 0 });
  },

  exitBatchMode() {
    this.setData({ batchMode: false, selectedIds: {}, selectedCount: 0 });
  },

  toggleSelectItem(e) {
    const id = e.currentTarget.dataset.id;
    const selectedIds = { ...this.data.selectedIds };
    if (selectedIds[id]) {
      delete selectedIds[id];
    } else {
      selectedIds[id] = true;
    }
    this.setData({ selectedIds, selectedCount: Object.keys(selectedIds).length });
  },

  selectAllOnPage() {
    const selectedIds = { ...this.data.selectedIds };
    this.data.displayRecords.forEach((item) => {
      selectedIds[item.id] = true;
    });
    this.setData({ selectedIds, selectedCount: Object.keys(selectedIds).length });
  },

  async batchDeleteSelected() {
    const ids = Object.keys(this.data.selectedIds);
    if (!ids.length) {
      info('请先选择要删除的记录');
      return;
    }

    try {
      await new Promise((resolve) => {
        wx.showModal({
          title: '确认删除',
          content: `确定要删除选中的 ${ids.length} 条记录吗？`,
          success: (res) => resolve(res.confirm)
        });
      });
    } catch (error) {
      return;
    }

    showLoading('删除中...');

    try {
      const result = await batchDeleteRecords(ids);
      const deletedCount = (result && result.count) || ids.length;

      this.setData({ batchMode: false, selectedIds: {}, selectedCount: 0 });
      await this.refreshRecords({ withLoading: false });
      hideLoading();
      success(`已删除 ${deletedCount} 条`);
    } catch (error) {
      hideLoading();
      info('删除失败，请重试');
    }
  },

  async exportToExcel() {
    if (this.data.isExporting) return;

    this.setData({ isExporting: true });
    showLoading('正在生成Excel...');

    try {
      const allRecords = await exportAllRecords(this._currentFilters);

      if (!allRecords.length) {
        hideLoading();
        info('没有可导出的记录');
        return;
      }

      const headers = ['姓名', '类型', '金额', '场景', '日期', '备注'];
      const rows = allRecords.map((item) => [
        String(item.name || ''),
        item.type === 'expense' ? '随礼' : '收礼',
        Number(item.amount || 0),
        String(item.scene || ''),
        String(item.date || ''),
        String(item.remark || '')
      ]);

      const wsData = [headers, ...rows];
      const ws = XLSX.utils.aoa_to_sheet(wsData);
      ws['!cols'] = [{ wch: 12 }, { wch: 6 }, { wch: 12 }, { wch: 8 }, { wch: 12 }, { wch: 20 }];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, '礼金记录');

      const wbout = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
      const buffer = new Uint8Array(wbout);

      const fs = wx.getFileSystemManager();
      const tmpPath = `${wx.env.USER_DATA_PATH}/礼金记录_${this._formatExportDate()}.xlsx`;
      fs.writeFileSync(tmpPath, buffer.buffer, 'binary');

      hideLoading();
      wx.openDocument({
        filePath: tmpPath,
        showMenu: true,
        success: () => success('已打开文件，可另存或分享'),
        fail: () => info('导出文件打开失败')
      });
    } catch (error) {
      hideLoading();
      console.error('Export error:', error);
      info('导出失败，请重试');
    } finally {
      this.setData({ isExporting: false });
    }
  },

  _formatExportDate() {
    const now = new Date();
    const y = now.getFullYear();
    const m = `${now.getMonth() + 1}`.padStart(2, '0');
    const d = `${now.getDate()}`.padStart(2, '0');
    return `${y}${m}${d}`;
  },

  onShareAppMessage() {
    return { title: '随礼不翻车｜礼金往来一目了然', path: '/pages/index/index' };
  },

  onShareTimeline() {
    return { title: '随礼不翻车｜礼金往来一目了然', query: '' };
  }
});
