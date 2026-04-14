const recordService = require('../../utils/record-service');
const vipUtil = require('../../utils/vip-util');
const { info, success } = require('../../utils/feedback');

Page({
  data: {
    filterOptions: ['全部', '待完成', '已完成'],
    currentFilter: '全部',
    memos: [],
    batchMode: false,
    selectedIds: [],
    isVip: false,
    pendingCount: 0,
    isAllSelected: false,
    loading: false
  },

  onShow() {
    this.refreshMemos();
    this.setData({ isVip: vipUtil.isVip() });
  },

  async refreshMemos() {
    if (this.data.loading) return;
    this.setData({ loading: true });

    try {
      const memos = await recordService.getMemoList(this.data.currentFilter);
      const summaryData = await this.getMemoSummaryFromList(memos);
      this.setData({
        memos: memos.map(m => ({
          ...m,
          offsetX: 0,
          selected: false
        })),
        pendingCount: summaryData.pendingCount,
        selectedIds: [],
        batchMode: false
      });
    } catch (error) {
      info('备忘录加载失败');
    } finally {
      this.setData({ loading: false });
    }
  },

  getMemoSummaryFromList(memos) {
    const pending = memos.filter(m => !m.completed);
    return {
      total: memos.length,
      pendingCount: pending.length,
      completedCount: memos.length - pending.length
    };
  },

  onFilterChange(e) {
    this.setData({
      currentFilter: this.data.filterOptions[e.currentTarget.dataset.index]
    });
    this.refreshMemos();
  },

  goToAdd() {
    wx.navigateTo({ url: '/pages/memo/edit' });
  },

  goToEdit(e) {
    const id = e.currentTarget.dataset.id;
    if (this.data.batchMode) {
      this.toggleSelect(id);
      return;
    }
    if (this.data.memos.some(m => Number(m.offsetX || 0) !== 0)) {
      this.closeAllActions();
      return;
    }
    wx.navigateTo({ url: `/pages/memo/edit?id=${id}` });
  },

  toggleSelect(e) {
    const id = typeof e === 'string' ? e : e.currentTarget.dataset.id;
    const selectedIds = [...this.data.selectedIds];
    const idx = selectedIds.indexOf(id);
    if (idx > -1) {
      selectedIds.splice(idx, 1);
    } else {
      selectedIds.push(id);
    }
    const isAllSelected = selectedIds.length === this.data.memos.length && this.data.memos.length > 0;
    this.setData({
      selectedIds,
      isAllSelected,
      memos: this.data.memos.map(m => ({
        ...m,
        selected: selectedIds.includes(m.id)
      }))
    });
  },

  toggleSelectAll() {
    const { isAllSelected, memos } = this.data;
    if (isAllSelected) {
      this.setData({
        selectedIds: [],
        isAllSelected: false,
        memos: memos.map(m => ({ ...m, selected: false }))
      });
    } else {
      const allIds = memos.map(m => m.id);
      this.setData({
        selectedIds: allIds,
        isAllSelected: true,
        memos: memos.map(m => ({ ...m, selected: true }))
      });
    }
  },

  enterBatchMode() {
    this.setData({ batchMode: true, selectedIds: [], isAllSelected: false });
  },

  exitBatchMode() {
    this.setData({
      batchMode: false,
      selectedIds: [],
      isAllSelected: false,
      memos: this.data.memos.map(m => ({ ...m, selected: false }))
    });
  },

  async batchComplete() {
    const { selectedIds } = this.data;
    if (!selectedIds.length) {
      info('请先选择备忘');
      return;
    }
    try {
      await recordService.batchCompleteMemos(selectedIds);
      success(`已完成${selectedIds.length}条备忘`);
      this.refreshMemos();
    } catch (error) {
      info('操作失败');
    }
  },

  batchDelete() {
    const { selectedIds } = this.data;
    if (!selectedIds.length) {
      info('请先选择备忘');
      return;
    }
    wx.showModal({
      title: '提示',
      content: `确定删除选中的${selectedIds.length}条备忘吗？`,
      success: async (res) => {
        if (!res.confirm) return;
        try {
          await recordService.batchDeleteMemos(selectedIds);
          success('删除成功');
          this.refreshMemos();
        } catch (error) {
          info('删除失败');
        }
      }
    });
  },

  async toggleComplete(e) {
    const id = e.currentTarget.dataset.id;
    try {
      await recordService.toggleMemoComplete(id);
      this.refreshMemos();
    } catch (error) {
      info('操作失败');
    }
  },

  deleteMemo(e) {
    const id = e.currentTarget.dataset.id;
    this.closeAllActions();
    wx.showModal({
      title: '提示',
      content: '确定要删除这条备忘吗？',
      success: async (res) => {
        if (!res.confirm) return;
        try {
          await recordService.deleteMemo(id);
          success('删除成功');
          this.refreshMemos();
        } catch (error) {
          info('删除失败');
        }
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
    if (index !== this.data.touchIndex) return;
    const deltaX = e.touches[0].clientX - this.data.touchStartX;
    const nextOffset = Math.min(0, Math.max(-124, deltaX));
    const memos = [...this.data.memos];
    memos.forEach((item, i) => {
      memos[i] = { ...item, offsetX: i === index ? nextOffset : 0 };
    });
    this.setData({ memos });
  },

  onItemTouchEnd(e) {
    const index = Number(e.currentTarget.dataset.index);
    const memos = [...this.data.memos];
    const currentOffset = Number(memos[index].offsetX || 0);
    const shouldOpen = Math.abs(currentOffset) > 62;
    memos[index] = { ...memos[index], offsetX: shouldOpen ? -124 : 0 };
    this.setData({ memos, touchIndex: -1 });
  },

  closeAllActions() {
    this.setData({
      memos: this.data.memos.map(m => ({ ...m, offsetX: 0 }))
    });
  },

  goToRecord(e) {
    const recordId = e.currentTarget.dataset.recordid;
    if (recordId) {
      wx.navigateTo({ url: `/pages/add/index?id=${recordId}` });
    }
  },

  onShareAppMessage() {
    return {
      title: '随礼备忘不遗漏｜人情往来记账助手',
      path: '/pages/index/index'
    };
  }
});
