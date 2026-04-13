const { envList } = require('./envList');

App({
  notifyUserInfoChange(userInfo = {}) {
    const listeners = this.userInfoListeners || [];
    listeners.forEach((listener) => {
      if (typeof listener === 'function') {
        listener(userInfo);
      }
    });
  },

  updateUserInfo(patch = {}) {
    const currentUserInfo = (this.globalData && this.globalData.userInfo) || {};
    const nextUserInfo = {
      avatarUrl: patch.avatarUrl || currentUserInfo.avatarUrl || '',
      nickName: patch.nickName || currentUserInfo.nickName || ''
    };
    this.globalData.userInfo = nextUserInfo;
    wx.setStorageSync('userInfo', nextUserInfo);
    this.notifyUserInfoChange(nextUserInfo);
    return nextUserInfo;
  },

  registerUserInfoListener(listener) {
    if (typeof listener !== 'function') {
      return () => {};
    }
    this.userInfoListeners = this.userInfoListeners || [];
    this.userInfoListeners.push(listener);
    return () => {
      this.userInfoListeners = (this.userInfoListeners || []).filter((item) => item !== listener);
    };
  },

  fetchUserInfo() {
    return new Promise((resolve, reject) => {
      wx.getUserInfo({
        success: (res) => {
          const userInfo = (res && res.userInfo) || {};
          const nextUserInfo = this.updateUserInfo({
            avatarUrl: userInfo.avatarUrl,
            nickName: userInfo.nickName
          });
          resolve(nextUserInfo);
        },
        fail: reject
      });
    });
  },

  getUserInfoBySetting() {
    return new Promise((resolve, reject) => {
      wx.getSetting({
        success: (res) => {
          const authSetting = (res && res.authSetting) || {};
          if (!authSetting['scope.userInfo']) {
            resolve(this.globalData.userInfo);
            return;
          }
          this.fetchUserInfo().then(resolve).catch(reject);
        },
        fail: reject
      });
    });
  },

  requestUserProfile() {
    return new Promise((resolve, reject) => {
      if (typeof wx.getUserProfile !== 'function') {
        reject(new Error('当前基础库不支持获取用户资料'));
        return;
      }
      wx.getUserProfile({
        desc: '用于完善头像和昵称展示',
        success: (res) => {
          const userInfo = (res && res.userInfo) || {};
          const nextUserInfo = this.updateUserInfo({
            avatarUrl: userInfo.avatarUrl,
            nickName: userInfo.nickName
          });
          resolve(nextUserInfo);
        },
        fail: reject
      });
    });
  },

  async tryRequestUserProfileOnProfileTap() {
    const currentUserInfo = (this.globalData && this.globalData.userInfo) || {};
    if ((currentUserInfo.avatarUrl && currentUserInfo.nickName) || this.profileAutoSyncing) {
      return {
        success: !!(currentUserInfo.avatarUrl && currentUserInfo.nickName),
        cancelled: false,
        userInfo: currentUserInfo
      };
    }
    this.profileAutoSyncing = true;
    try {
      const nextUserInfo = await this.requestUserProfile();
      return {
        success: !!(nextUserInfo.avatarUrl && nextUserInfo.nickName),
        cancelled: false,
        userInfo: nextUserInfo
      };
    } catch (error) {
      const message = String((error && error.errMsg) || (error && error.message) || '');
      return {
        success: false,
        cancelled: /cancel/i.test(message),
        userInfo: this.globalData.userInfo
      };
    } finally {
      this.profileAutoSyncing = false;
    }
  },

  async ensureUserInfoReady() {
    const profileFetched = wx.getStorageSync('profileFetched');
    const currentUserInfo = (this.globalData && this.globalData.userInfo) || {};
    
    if (currentUserInfo.avatarUrl && currentUserInfo.nickName) {
      return currentUserInfo;
    }
    
    if (profileFetched) {
      return currentUserInfo;
    }

    try {
      const result = await this.getUserInfoBySetting();
      wx.setStorageSync('profileFetched', true);
      return result;
    } catch (error) {
      wx.setStorageSync('profileFetched', true);
      return this.globalData.userInfo;
    }
  },

  onLaunch: function () {
    const storedUserInfo = wx.getStorageSync('userInfo') || {};
    const defaultEnv = envList[0] ? envList[0].envId : '';
    this.userInfoListeners = [];
    this.globalData = {
      env: defaultEnv,
      userInfo: {
        avatarUrl: storedUserInfo.avatarUrl || "",
        nickName: storedUserInfo.nickName || ""
      }
    };

    this.ensureUserInfoReady();

    if (!wx.cloud) {
      console.error("请使用 2.2.3 或以上的基础库以使用云能力");
    } else {
      wx.cloud.init({
        env: this.globalData.env,
        traceUser: true,
      });
    }
  },
});
