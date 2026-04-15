const {
  clearAllData,
  getRecordList
} = require('../../utils/record-service');
const {
  hideLoading,
  info,
  showLoading,
  success
} = require('../../utils/feedback');
const vipUtil = require('../../utils/vip-util');
const recordStore = require('../../utils/record-store');

Page({
  data: {
    userInfo: {
      avatarUrl: '',
      nickName: ''
    },
    hasUserInfo: false,
    msgNotify: true,
    lastYearNotify: true,
    isVip: false,
    vipType: 'free',
    contactCount: 0
  },

  onLoad() {
    this.syncFromGlobal();
  },

  onShow() {
    const app = getApp();
    if (!this.unregisterUserInfoListener) {
      this.unregisterUserInfoListener = app.registerUserInfoListener((userInfo = {}) => {
        let avatarUrl = userInfo.avatarUrl || '';
        const nickName = userInfo.nickName || '';
        
        if (avatarUrl && (avatarUrl.includes('POgEwh4mIHO4nibH0KlMECNjjGxQUq24') || avatarUrl.includes('thirdwx.qlogo.cn') || avatarUrl.includes('mmopen'))) {
          avatarUrl = '';
        }
        
        this.setData({
          userInfo: {
            avatarUrl,
            nickName
          },
          hasUserInfo: !!(avatarUrl && nickName)
        });
      });
    }
    this.syncFromGlobal();
    this.updateVipStatus();
    if (typeof this.getTabBar === 'function' &&
        this.getTabBar()) {
      this.getTabBar().setData({
        selected: 3
      })
    }
  },

  onHide() {
    if (this.unregisterUserInfoListener) {
      this.unregisterUserInfoListener();
      this.unregisterUserInfoListener = null;
    }
  },

  syncFromGlobal() {
    const app = getApp();
    const userInfo = (app.globalData && app.globalData.userInfo) || {};
    let avatarUrl = userInfo.avatarUrl || '';
    const nickName = userInfo.nickName || '';
    
    if (avatarUrl && (avatarUrl.includes('POgEwh4mIHO4nibH0KlMECNjjGxQUq24') || avatarUrl.includes('thirdwx.qlogo.cn') || avatarUrl.includes('mmopen'))) {
      avatarUrl = '';
    }
    
    this.setData({
      userInfo: {
        avatarUrl,
        nickName
      },
      hasUserInfo: !!(avatarUrl && nickName)
    });
  },

  async updateVipStatus() {
    try {
      const records = await getRecordList();
      const contactNames = new Set(records.map(r => r.name).filter(Boolean));
      this.setData({
        isVip: status.isVip,
        vipType: status.type,
        contactCount: contactNames.size
      });
    } catch (e) {
      const records = recordStore.listRecords();
      const contactNames = new Set(records.map(r => r.name).filter(Boolean));
      this.setData({
        isVip: status.isVip,
        vipType: status.type,
        contactCount: contactNames.size
      });
    }
  },

  persistUserInfo(patch) {
    const app = getApp();
    const nextUserInfo = app.updateUserInfo({
      ...this.data.userInfo,
      ...patch
    });
    this.setData({ userInfo: nextUserInfo });
  },

  onChooseAvatar(e) {
    const { avatarUrl } = e.detail;
    this.persistUserInfo({ avatarUrl });
  },

  onInputNickname(e) {
    this.persistUserInfo({ nickName: e.detail.value });
  },

  openVip() {
    wx.showModal({
      title: 'PRO会员',
      content: '当前所有功能已免费开放：\n· 无限备忘录条数\n· 重复提醒（每周/每年）\n· 批量操作备忘\n· 黄道吉日定制择吉\n· 无限记录容量\n· 导出报表',
      showCancel: false,
      confirmText: '知道了'
    });
  },

  goToMemos() {
    wx.navigateTo({ url: '/pages/memo/index' });
  },

  goToContacts() {
    info('常用联系人管理开发中');
  },

  goToLuckyday() {
    wx.navigateTo({ url: '/pages/luckyday/index' });
  },

  goToFortune() {
    wx.navigateTo({ url: '/pages/fortune/index' });
  },

  openReminderSettings() {
    wx.showActionSheet({
      itemList: [
        this.data.msgNotify ? '关闭消息提醒' : '开启消息提醒',
        this.data.lastYearNotify ? '关闭去年今天推送' : '开启去年今天推送'
      ],
      success: (res) => {
        if (res.tapIndex === 0) {
          this.setData({ msgNotify: !this.data.msgNotify });
          info(this.data.msgNotify ? '已开启消息提醒' : '已关闭消息提醒');
        } else if (res.tapIndex === 1) {
          this.setData({ lastYearNotify: !this.data.lastYearNotify });
          info(this.data.lastYearNotify ? '已开启去年今天推送' : '已关闭去年今天推送');
        }
      }
    });
  },

  onMsgChange(e) {
    this.setData({
      msgNotify: e.detail.value
    });
    info(e.detail.value ? '已开启消息提醒' : '已关闭消息提醒');
  },

  clearAllUserData() {
    wx.showModal({
      title: '清空数据',
      content: '确认要清空数据吗？',
      success: (firstRes) => {
        if (!firstRes.confirm) {
          return;
        }

        wx.showModal({
          title: '高危操作确认',
          content: '危险提示：该操作会永久删除账单记录、统计结果与个人信息缓存，删除后不可恢复。',
          confirmColor: '#D93025',
          success: async (secondRes) => {
            if (!secondRes.confirm) {
              return;
            }

            try {
              showLoading('清空中...');
              await clearAllData();
              this.syncFromGlobal();
              success('数据已清空');
            } catch (error) {
              info('清空失败');
            } finally {
              hideLoading();
            }
          }
        });
      }
    });
  },

  showAbout() {
    wx.showModal({
      title: '关于我们',
      content: '随份子记账神器 v2.0.0\n让你的份子钱明明白白',
      showCancel: false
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
