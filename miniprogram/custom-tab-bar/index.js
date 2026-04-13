Component({
  data: {
    selected: 0
  },
  methods: {
    switchTab(e) {
      const data = e.currentTarget.dataset
      const url = data.path
      wx.switchTab({ url })
      this.setData({
        selected: Number(data.index)
      })
    },
    navigateToAdd() {
      wx.navigateTo({
        url: '/pages/add/index'
      })
    },
    onProfileTabTap() {
      wx.switchTab({ url: '/pages/profile/index' })
      this.setData({ selected: 3 })
    },
    onChooseAvatarByTab(e) {
      const { avatarUrl } = e.detail || {}
      if (avatarUrl) {
        const app = getApp()
        if (app && app.updateUserInfo) {
          app.updateUserInfo({ avatarUrl })
        }
      }
      wx.switchTab({ url: '/pages/profile/index' })
      this.setData({ selected: 3 })
    },
    noop() {}
  }
})