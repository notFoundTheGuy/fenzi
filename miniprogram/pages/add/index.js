const {
  formatDate
} = require('../../utils/record-store');
const {
  getRecordDetail,
  saveRecord
} = require('../../utils/record-service');
const {
  hideLoading,
  info,
  showLoading,
  success
} = require('../../utils/feedback');

Page({
  data: {
    from: '',
    recordId: '',
    currentType: 'expense',
    sceneOptions: ['结婚', '生子', '乔迁', '寿宴', '升学', '生日', '其他'],
    formData: {
      name: '',
      amount: '',
      scene: '结婚',
      date: '',
      remark: '',
      needReminder: false,
      reminderDate: '',
      voucher: ''
    }
  },

  onLoad(options) {
    this.setData({
      from: options.from || ''
    });
    this.initializePage(options);
  },

  async initializePage(options) {
    const today = formatDate(new Date());
    const nextData = {
      'formData.date': today
    };

    try {
      showLoading('加载中...');
      if (options.id) {
        const record = await getRecordDetail(options.id);

        if (record) {
          nextData.recordId = record.id;
          nextData.currentType = record.type;
          nextData.formData = {
            name: record.name,
            amount: String(record.amount),
            scene: record.scene,
            date: record.date,
            remark: record.remark,
            needReminder: record.needReminder,
            reminderDate: record.reminderDate,
            voucher: record.voucher
          };

          wx.setNavigationBarTitle({
            title: '编辑记录'
          });
        }
      }
    } catch (error) {
      info('记录加载失败');
    } finally {
      hideLoading();
    }

    this.setData(nextData);
  },

  switchType(e) {
    this.setData({
      currentType: e.currentTarget.dataset.type
    });
  },

  onNameInput(e) {
    this.setData({
      'formData.name': e.detail.value
    });
  },

  onAmountInput(e) {
    this.setData({
      'formData.amount': e.detail.value
    });
  },

  onRemarkInput(e) {
    this.setData({
      'formData.remark': e.detail.value
    });
  },

  onSceneChange(e) {
    this.setData({
      'formData.scene': this.data.sceneOptions[e.detail.value]
    });
  },

  onDateChange(e) {
    this.setData({
      'formData.date': e.detail.value
    });
  },

  onReminderChange(e) {
    this.setData({
      'formData.needReminder': e.detail.value
    });
  },

  onReminderDateChange(e) {
    this.setData({
      'formData.reminderDate': e.detail.value
    });
  },

  uploadImage() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        this.setData({
          'formData.voucher': res.tempFiles[0].tempFilePath
        });
      }
    });
  },

  handleBatch(e) {
    wx.navigateTo({
      url: `/pages/import/index?mode=${e.currentTarget.dataset.action}`
    });
  },

  cancel() {
    wx.navigateBack({
      fail: () => {
        wx.switchTab({
          url: '/pages/index/index'
        });
      }
    });
  },

  async save() {
    const { formData, currentType, recordId } = this.data;
    const payload = {
      id: recordId,
      type: currentType,
      name: formData.name,
      amount: Number(formData.amount),
      scene: formData.scene,
      date: formData.date,
      remark: formData.remark,
      needReminder: formData.needReminder,
      reminderDate: formData.needReminder ? formData.reminderDate : '',
      voucher: formData.voucher
    };

    if (!payload.name || !payload.amount) {
      info('请填写姓名和金额');
      return;
    }

    if (payload.needReminder && !payload.reminderDate) {
      info('请选择提醒日期');
      return;
    }

    try {
      showLoading('保存中...');
      await saveRecord(payload);
    } catch (error) {
      info('保存失败，请稍后重试');
      hideLoading();
      return;
    }
    hideLoading();

    success(recordId ? '修改成功' : '保存成功');

    setTimeout(() => {
      if (this.data.from === 'list') {
        wx.navigateBack({
          fail: () => {
            wx.switchTab({
              url: '/pages/list/index'
            });
          }
        });
        return;
      }

      wx.switchTab({
        url: '/pages/index/index'
      });
    }, 1200);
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
