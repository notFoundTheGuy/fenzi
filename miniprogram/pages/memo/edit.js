const recordService = require('../../utils/record-service');
const recordStore = require('../../utils/record-store');
const { getRecordList } = require('../../utils/record-service');
const vipUtil = require('../../utils/vip-util');
const reminderManager = require('../../utils/reminder-manager');
const { hideLoading, info, showLoading, success } = require('../../utils/feedback');

Page({
  data: {
    memoId: '',
    formData: {
      title: '',
      remindTime: '',
      remindDate: '',
      remindTimePart: '10:00',
      contactName: '',
      contactId: '',
      recordId: '',
      remark: '',
      repeat: 'none'
    },
    contactOptions: [],
    recordOptions: [],
    repeatOptions: ['单次', '每周', '每年'],
    repeatValues: ['none', 'weekly', 'yearly'],
    isVip: false,
    suggestTitles: ['买伴手礼', '参加婚礼', '准备红包', '买贺卡', '参加宴席', '准备回礼']
  },

  onLoad(options) {
    this.setData({ isVip: vipUtil.isVip() });
    this.loadContacts();
    this.loadRecords();

    if (options.id) {
      this.loadMemo(options.id);
    } else {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const defaultTime = this.formatDateTime(tomorrow);
      const updates = {
        'formData.remindTime': defaultTime,
        'formData.remindDate': defaultTime.split(' ')[0],
        'formData.remindTimePart': defaultTime.split(' ')[1] || '10:00'
      };
      if (options.title) {
        updates['formData.title'] = decodeURIComponent(options.title);
      }
      if (options.remindTime) {
        const decoded = decodeURIComponent(options.remindTime);
        updates['formData.remindTime'] = decoded;
        updates['formData.remindDate'] = decoded.split(' ')[0] || '';
        updates['formData.remindTimePart'] = decoded.split(' ')[1] || '10:00';
      }
      this.setData(updates);
    }
  },

  async loadMemo(id) {
    try {
      const memo = await recordService.getMemoDetail(id);
      if (memo) {
        this.setData({
          memoId: memo.id,
          formData: {
            title: memo.title,
            remindTime: memo.remindTime,
            remindDate: memo.remindTime ? memo.remindTime.split(' ')[0] : '',
            remindTimePart: memo.remindTime ? (memo.remindTime.split(' ')[1] || '10:00') : '10:00',
            contactName: memo.contactName,
            contactId: memo.contactId,
            recordId: memo.recordId,
            remark: memo.remark,
            repeat: memo.repeat
          }
        });
        wx.setNavigationBarTitle({ title: '编辑备忘' });
      }
    } catch (error) {
      info('备忘加载失败');
    }
  },

  async loadContacts() {
    try {
      const records = await getRecordList();
      const contactMap = {};
      records.forEach(r => {
        if (r.name && !contactMap[r.name]) {
          contactMap[r.name] = { name: r.name, id: r.id };
        }
      });
      this.setData({
        contactOptions: Object.values(contactMap).slice(0, 50)
      });
    } catch (e) {
      const records = recordStore.listRecords();
      const contactMap = {};
      records.forEach(r => {
        if (r.name && !contactMap[r.name]) {
          contactMap[r.name] = { name: r.name, id: r.id };
        }
      });
      this.setData({
        contactOptions: Object.values(contactMap).slice(0, 50)
      });
    }
  },

  async loadRecords() {
    try {
      const records = await getRecordList();
      this.setData({
        recordOptions: records.slice(0, 30).map(r => ({
          id: r.id,
          label: `${r.name} - ${r.scene} ¥${r.amount}`
        }))
      });
    } catch (e) {
      const records = recordStore.listRecords();
      this.setData({
        recordOptions: records.slice(0, 30).map(r => ({
          id: r.id,
          label: `${r.name} - ${r.scene} ¥${r.amount}`
        }))
      });
    }
  },

  formatDateTime(date) {
    const y = date.getFullYear();
    const m = `${date.getMonth() + 1}`.padStart(2, '0');
    const d = `${date.getDate()}`.padStart(2, '0');
    const h = `${date.getHours()}`.padStart(2, '0');
    const min = `${date.getMinutes()}`.padStart(2, '0');
    return `${y}-${m}-${d} ${h}:${min}`;
  },

  onTitleInput(e) {
    this.setData({ 'formData.title': e.detail.value });
  },

  onSuggestTap(e) {
    this.setData({ 'formData.title': e.currentTarget.dataset.text });
  },

  onDateChange(e) {
    const timePart = this.data.formData.remindTimePart || '10:00';
    this.setData({
      'formData.remindDate': e.detail.value,
      'formData.remindTime': `${e.detail.value} ${timePart}`
    });
  },

  onTimeChange(e) {
    const datePart = this.data.formData.remindDate || '';
    if (datePart) {
      this.setData({
        'formData.remindTimePart': e.detail.value,
        'formData.remindTime': `${datePart} ${e.detail.value}`
      });
    }
  },

  onContactChange(e) {
    const idx = e.detail.value;
    const contact = this.data.contactOptions[idx];
    if (contact) {
      this.setData({
        'formData.contactName': contact.name,
        'formData.contactId': contact.id
      });
    }
  },

  onRecordChange(e) {
    const idx = e.detail.value;
    const record = this.data.recordOptions[idx];
    if (record) {
      this.setData({ 'formData.recordId': record.id });
    }
  },

  onRemarkInput(e) {
    this.setData({ 'formData.remark': e.detail.value });
  },

  onRepeatChange(e) {
    const val = this.data.repeatValues[e.detail.value];
    this.setData({ 'formData.repeat': val });
  },

  cancel() {
    wx.navigateBack({
      fail: () => wx.switchTab({ url: '/pages/index/index' })
    });
  },

  async save() {
    if (this._saving) return;
    this._saving = true;

    const { formData, memoId } = this.data;
    if (!formData.title.trim()) {
      info('请填写备忘标题');
      this._saving = false;
      return;
    }
    if (!formData.remindTime) {
      info('请选择提醒时间');
      this._saving = false;
      return;
    }

    if (formData.remindTime) {
        await reminderManager.requestSubscribeMessage('memo', formData);
      }

    try {
      showLoading('保存中...');
      await recordService.saveMemo({
        id: memoId || undefined,
        title: formData.title,
        remindTime: formData.remindTime,
        contactName: formData.contactName,
        contactId: formData.contactId,
        recordId: formData.recordId,
        remark: formData.remark,
        repeat: formData.repeat
      });
      hideLoading();
      success(memoId ? '修改成功' : '保存成功');

      setTimeout(() => {
        wx.navigateBack({
          fail: () => wx.switchTab({ url: '/pages/index/index' })
        });
      }, 1200);
    } catch (error) {
      hideLoading();
      this._saving = false;
      const message = String((error && error.message) || '');
      if (message.includes('数据校验失败')) {
        info(message);
      } else {
        info('保存失败，请稍后重试');
      }
    }
  },

  onShareAppMessage() {
    return {
      title: '随礼备忘不遗漏｜人情往来记账助手',
      path: '/pages/index/index'
    };
  }
});
