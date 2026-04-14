const cloud = require("wx-server-sdk");
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext();

  switch (event.type) {
    case "getOpenId":
      return {
        openid: OPENID,
        appid: cloud.getWXContext().APPID,
        unionid: cloud.getWXContext().UNIONID,
      };
    default:
      return {
        success: false,
        errMsg: '未知操作类型'
      };
  }
};
