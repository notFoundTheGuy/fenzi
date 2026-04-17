let loadingCounter = 0;

function showLoading(title = '加载中...') {
  loadingCounter += 1;
  wx.showLoading({
    title,
    mask: true
  });
}

function updateLoading(title = '加载中...') {
  if (loadingCounter > 0) {
    wx.showLoading({
      title,
      mask: true
    });
  }
}

function hideLoading() {
  if (loadingCounter <= 0) {
    return;
  }
  loadingCounter -= 1;
  if (loadingCounter === 0) {
    wx.hideLoading();
  }
}

function forceHideLoading() {
  loadingCounter = 0;
  wx.hideLoading();
}

function info(title) {
  wx.showToast({
    title,
    icon: 'none'
  });
}

function success(title) {
  wx.showToast({
    title,
    icon: 'success'
  });
}

module.exports = {
  forceHideLoading,
  hideLoading,
  info,
  showLoading,
  success,
  updateLoading
};
