const cloud = require('wx-server-sdk');
const axios = require('axios');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

const TEMPLATE_ID = 'xSsL8Xa6TWLHz9aQQhD9paFM4tJ2QAvSWHNyNAnG8NU';
const APPID = 'wx401e19ef1395979d';
const APPSECRET = '907bde613e3b01fe71b469dbcfc41757';

let tokenCache = {
  accessToken: '',
  expiresAt: 0
};

exports.main = async (event, context) => {
  if (event.action === 'sendReminder') {
    return await sendReminder(event);
  }

  if (event.action === 'checkAndSend') {
    return await checkAndSend();
  }

  if (event.Type === 'Timer' || event.TriggerName === 'reminderChecker') {
    return await checkAndSend();
  }

  return { success: false, errMsg: '未知操作类型' };
};

async function getAccessToken(forceRefresh = false) {
  if (!APPSECRET || APPSECRET === 'YOUR_APPSECRET_HERE') {
    throw new Error('请先在云函数 index.js 中配置 APPSECRET');
  }

  if (!forceRefresh && tokenCache.accessToken && tokenCache.expiresAt > Date.now() + 300000) {
    return tokenCache.accessToken;
  }

  try {
    const response = await axios.get('https://api.weixin.qq.com/cgi-bin/token', {
      params: {
        grant_type: 'client_credential',
        appid: APPID,
        secret: APPSECRET
      }
    });

    const data = response.data;

    if (data.access_token) {
      tokenCache = {
        accessToken: data.access_token,
        expiresAt: Date.now() + (data.expires_in || 7200) * 1000
      };
      return data.access_token;
    } else {
      console.error('[getAccessToken] 获取失败:', JSON.stringify(data));
      throw new Error('获取 access_token 失败: ' + (data.errmsg || '未知错误') + ' (errcode: ' + data.errcode + ')');
    }
  } catch (err) {
    console.error('[getAccessToken] 请求失败:', err.message);
    throw err;
  }
}

async function sendSubscribeMessage(touser, messageData, page) {
  const accessToken = await getAccessToken();

  const payload = {
    touser: touser,
    template_id: TEMPLATE_ID,
    page: page || 'pages/reminder/index',
    miniprogram_state: 'formal',
    lang: 'zh_CN',
    data: messageData
  };

  try {
    const response = await axios.post(
      'https://api.weixin.qq.com/cgi-bin/message/subscribe/send?access_token=' + accessToken,
      payload
    );

    const result = response.data;

    if (result.errcode === 0) {
      return { success: true, data: result };
    } else if (result.errcode === 40001 || result.errcode === 42001) {
      const newAccessToken = await getAccessToken(true);
      const retryResponse = await axios.post(
        'https://api.weixin.qq.com/cgi-bin/message/subscribe/send?access_token=' + newAccessToken,
        payload
      );
      const retryResult = retryResponse.data;
      if (retryResult.errcode === 0) {
        return { success: true, data: retryResult };
      } else {
        console.error('[sendSubscribeMessage] 重试发送失败:', JSON.stringify(retryResult));
        return { success: false, errMsg: retryResult.errmsg, errcode: retryResult.errcode };
      }
    } else {
      console.error('[sendSubscribeMessage] 发送失败:', JSON.stringify(result));
      return { success: false, errMsg: result.errmsg, errcode: result.errcode };
    }
  } catch (err) {
    console.error('[sendSubscribeMessage] 请求异常:', err.message);
    return { success: false, errMsg: err.message };
  }
}

async function sendReminder(event) {
  const { page, data, touser } = event;

  if (!touser) {
    return { success: false, errMsg: '缺少用户 openid' };
  }

  if (!data || typeof data !== 'object') {
    return { success: false, errMsg: '缺少消息数据' };
  }

  return await sendSubscribeMessage(touser, data, page);
}

function isValidOpenid(openid) {
  return openid && typeof openid === 'string' && openid.length >= 20 && /^[a-zA-Z0-9_-]+$/.test(openid);
}

function getUserOpenid(item) {
  const openid = item.openid || item._openid;
  return isValidOpenid(openid) ? openid : null;
}

function isDue(remindTimeStr, nowStr) {
  if (!remindTimeStr) return false;
  try {
    const rDate = new Date(String(remindTimeStr).replace(' ', 'T'));
    const nDate = new Date(nowStr.replace(' ', 'T'));
    if (!isNaN(rDate.getTime()) && !isNaN(nDate.getTime())) {
      return rDate <= nDate;
    }
  } catch (e) { /* fallback */ }
  return String(remindTimeStr) <= nowStr;
}

function getBeijingNowStr() {
  const utcNow = new Date();
  const chinaOffset = 8 * 60 * 60 * 1000;
  const now = new Date(utcNow.getTime() + chinaOffset);
  return now.getUTCFullYear() + '-' +
    String(now.getUTCMonth() + 1).padStart(2, '0') + '-' +
    String(now.getUTCDate()).padStart(2, '0') + ' ' +
    String(now.getUTCHours()).padStart(2, '0') + ':' +
    String(now.getUTCMinutes()).padStart(2, '0');
}

async function checkAndSend() {
  const nowStr = getBeijingNowStr();

  let successCount = 0;
  let failCount = 0;
  let skipCount = 0;

  try {
    const allRecords = await db.collection('records')
      .where({
        needReminder: true,
        reminderDate: _.neq('')
      })
      .get();

    const records = allRecords.data.filter(r => isDue(r.reminderDate, nowStr));

    for (const record of records) {
      const userOpenid = getUserOpenid(record);

      if (!userOpenid) {
        console.error('[checkAndSend] 跳过无有效openid的记录:', record.name);
        skipCount++;
        continue;
      }

      const messageData = {
        time9: { value: record.reminderDate },
        thing10: { value: '给' + record.name + '回礼' },
        thing2: { value: record.scene + ' ¥' + record.amount }
      };

      try {
        const result = await sendSubscribeMessage(userOpenid, messageData);
        if (result.success) {
          await db.collection('records').doc(record._id).update({
            data: { needReminder: false }
          });
          successCount++;
        } else {
          console.error('[checkAndSend] 发送回礼消息失败:', record.name, result.errMsg);
          failCount++;
        }
      } catch (err) {
        console.error('[checkAndSend] 发送回礼消息异常:', record.name, err.message);
        failCount++;
      }
    }

    const allMemos = await db.collection('memos')
      .where({
        completed: false,
        remindTime: _.neq('')
      })
      .get();

    const memos = allMemos.data.filter(m => {
      if (m.remindNotified) return false;
      return isDue(m.remindTime, nowStr);
    });

    for (const memo of memos) {
      const userOpenid = getUserOpenid(memo);

      if (!userOpenid) {
        console.error('[checkAndSend] 跳过无有效openid的备忘:', memo.title);
        skipCount++;
        continue;
      }

      const messageData = {
        time9: { value: memo.remindTime },
        thing10: { value: memo.title },
        thing2: { value: memo.remark || '请及时处理' }
      };

      try {
        const result = await sendSubscribeMessage(userOpenid, messageData);
        if (result.success) {
          await db.collection('memos').doc(memo._id).update({
            data: { remindNotified: true }
          });
          successCount++;
        } else {
          console.error('[checkAndSend] 发送备忘消息失败:', memo.title, result.errMsg);
          failCount++;
        }
      } catch (err) {
        console.error('[checkAndSend] 发送备忘消息异常:', memo.title, err.message);
        failCount++;
      }
    }

    return {
      success: true,
      data: {
        records: records.length,
        memos: memos.length,
        successCount: successCount,
        failCount: failCount,
        skipCount: skipCount
      }
    };
  } catch (err) {
    console.error('[checkAndSend] 执行失败:', err);
    return { success: false, errMsg: err.message };
  }
}
