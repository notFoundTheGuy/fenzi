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
const reminderManager = require('../../utils/reminder-manager');

Page({
  data: {
    from: '',
    recordId: '',
    currentType: 'expense',
    sceneOptions: ['结婚', '生子', '乔迁', '寿宴', '丧事吊唁', '升学', '生日', '其他'],
    formData: {
      name: '',
      amount: '',
      scene: '结婚',
      date: '',
      remark: '',
      needReminder: false,
      reminderDate: '',
      reminderTime: '09:00',
      voucher: ''
    },
    showLuckyLink: true
  },

  onLoad(options) {
    const luckyScenes = ['结婚', '乔迁', '寿宴', '生子办酒', '丧事吊唁'];
    const sceneMap = { '生子办酒': '生子' };
    let showLuckyLink = true;

    if (options.scene) {
      const rawScene = decodeURIComponent(options.scene);
      const mappedScene = sceneMap[rawScene] || rawScene;
      const idx = this.data.sceneOptions.indexOf(mappedScene);
      if (idx > -1) {
        this.setData({ 'formData.scene': mappedScene });
        showLuckyLink = luckyScenes.includes(rawScene);
      }
    }

    if (options.date) {
      this.setData({ 'formData.date': decodeURIComponent(options.date) });
    }

    this.setData({
      from: options.from || '',
      showLuckyLink
    });

    this.initializePage(options);
  },

  async initializePage(options) {
    const today = formatDate(new Date());
    const nextData = {
      'formData.date': this.data.formData.date || today
    };

    try {
      showLoading('加载中...');
      if (options.id) {
        const record = await getRecordDetail(options.id);

        if (record) {
          nextData.recordId = record.id;
          nextData.currentType = record.type;
          const reminderDate = record.reminderDate || '';
          const reminderDatePart = reminderDate.includes(' ') ? reminderDate.split(' ')[0] : reminderDate;
          const reminderTimePart = reminderDate.includes(' ') ? reminderDate.split(' ')[1] : '09:00';
          nextData.formData = {
            name: record.name,
            amount: String(record.amount),
            scene: record.scene,
            date: record.date,
            remark: record.remark,
            needReminder: record.needReminder,
            reminderDate: reminderDatePart,
            reminderTime: reminderTimePart,
            voucher: record.voucher
          };

          const luckyScenes = ['结婚', '乔迁', '寿宴', '生子', '丧事吊唁'];
          nextData.showLuckyLink = luckyScenes.includes(record.scene);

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
    const amount = String(e.detail.value || '').slice(0, 7);
    this.setData({
      'formData.amount': amount
    });
  },

  onRemarkInput(e) {
    this.setData({
      'formData.remark': e.detail.value
    });
  },

  onSceneChange(e) {
    const scene = this.data.sceneOptions[e.detail.value];
    const luckyScenes = ['结婚', '乔迁', '寿宴', '生子', '丧事吊唁'];
    this.setData({
      'formData.scene': scene,
      showLuckyLink: luckyScenes.includes(scene)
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

  onReminderTimeChange(e) {
    this.setData({
      'formData.reminderTime': e.detail.value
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
    const importType = this.data.currentType || 'income';
    wx.navigateTo({
      url: `/pages/import/index?mode=${e.currentTarget.dataset.action}&type=${importType}`
    });
  },

  goToLuckyday() {
    wx.navigateTo({
      url: `/pages/luckyday/index?scene=${encodeURIComponent(this.data.formData.scene)}`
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
    if (this._saving) return;
    this._saving = true;

    const { formData, currentType, recordId } = this.data;
    const reminderDateFull = formData.needReminder && formData.reminderDate
      ? `${formData.reminderDate} ${formData.reminderTime || '09:00'}`
      : '';
    const payload = {
      id: recordId,
      type: currentType,
      name: formData.name,
      amount: Number(formData.amount),
      scene: formData.scene,
      date: formData.date,
      remark: formData.remark,
      needReminder: formData.needReminder,
      reminderDate: formData.needReminder ? reminderDateFull : '',
      voucher: formData.voucher
    };

    if (!payload.name || !payload.amount) {
      info('请填写姓名和金额');
      this._saving = false;
      return;
    }

    if (payload.needReminder && !payload.reminderDate) {
      info('请选择提醒日期');
      this._saving = false;
      return;
    }

    if (payload.needReminder) {
      await reminderManager.requestSubscribeMessage('gift', payload);
    }

    try {
      showLoading('保存中...');
      await saveRecord(payload);
    } catch (error) {
      info('保存失败，请稍后重试');
      hideLoading();
      this._saving = false;
      return;
    }
    hideLoading();

    success(recordId ? '修改成功' : '保存成功');

    setTimeout(() => {
      if (this.data.from === 'list' || this.data.from === 'reminder') {
        wx.navigateBack({
          fail: () => {
            wx.navigateTo({
              url: this.data.from === 'reminder' ? '/pages/reminder/index' : '/pages/list/index'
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
