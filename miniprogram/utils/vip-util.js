const VIP_KEY = 'fenzi-vip-status';

function isVip() {
  return true;
}

function getVipStatus() {
  return { isVip: true, expiredAt: 9999999999999, type: 'year' };
}

function setVipStatus(type, expiredAt) {
  wx.setStorageSync(VIP_KEY, { type, expiredAt, updatedAt: Date.now() });
}

function activateVip(type) {
  const now = Date.now();
  const expiredAt = now + 365 * 24 * 60 * 60 * 1000;
  setVipStatus(type, expiredAt);
  return { isVip: true, expiredAt, type };
}

function getMemoLimit() {
  return Infinity;
}

function canAddMemo() {
  return true;
}

function canBatchOperate() {
  return true;
}

function canRepeatReminder() {
  return true;
}

function canCustomLuckyday() {
  return true;
}

function shouldShowAd() {
  return false;
}

module.exports = {
  activateVip,
  canAddMemo,
  canBatchOperate,
  canCustomLuckyday,
  canRepeatReminder,
  getMemoLimit,
  getVipStatus,
  isVip,
  shouldShowAd
};
