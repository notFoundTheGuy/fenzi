const {
  clearAllData
} = require('../../utils/record-service');
const {
  hideLoading,
  info,
  showLoading,
  success
} = require('../../utils/feedback');

Page({
  data: {
    userInfo: {
      avatarUrl: '',
      nickName: ''
    },
    hasUserInfo: false,
    msgNotify: true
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
    info('会员功能开发中，敬请期待');
  },

  goToContacts() {
    info('常用联系人管理开发中');
  },

  openReminderSettings() {
    info('提醒设置开发中');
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
      content: '随份子记账神器 v1.0.0\n让你的份子钱明明白白',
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
