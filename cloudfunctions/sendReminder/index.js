const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext();

  if (event.action === 'sendReminder') {
    return await sendReminder(event, OPENID);
  }

  if (event.action === 'checkAndSend') {
    return await checkAndSend();
  }

  return { success: false, errMsg: '未知操作' };
};

async function sendReminder(event, openid) {
  const { templateId = 'xSsL8Xa6TWLHz9aQQhD9paFM4tJ2QAvSWHNyNAnG8NU', page, data } = event;

  if (!templateId) {
    return { success: false, errMsg: '缺少模板ID' };
  }

  try {
    const result = await cloud.openapi.subscribeMessage.send({
      touser: openid,
      templateId,
      page: page || 'pages/index/index',
      data: data || {},
      miniprogramState: 'formal'
    });
    return { success: true, data: result };
  } catch (error) {
    return { success: false, errMsg: error.message || '发送失败' };
  }
}

async function checkAndSend() {
  return { success: false, errMsg: '定时触发功能需要配置云函数定时触发器，请参考文档设置' };
}
