const {
  formatAmount,
  formatDate
} = require('../../utils/record-store');
const {
  recognizePhoto,
  saveBatchRecords,
  transcribeAudio
} = require('../../utils/record-service');
const {
  parseTabularText,
  parseVoiceText
} = require('../../utils/import-parser');
const {
  hideLoading,
  info,
  showLoading,
  success
} = require('../../utils/feedback');

let recordManager = null;

function createEmptyImportedRecord() {
  return {
    key: `draft_${Date.now()}_${Math.random().toString(16).slice(2, 6)}`,
    name: '',
    amount: '',
    remark: ''
  };
}

function compressImageFile(filePath) {
  return new Promise((resolve) => {
    if (!filePath) {
      resolve('');
      return;
    }
    wx.compressImage({
      src: filePath,
      quality: 72,
      success: (res) => {
        resolve(res.tempFilePath || filePath);
      },
      fail: () => {
        resolve(filePath);
      }
    });
  });
}

function isRecognizeTimeoutError(error) {
  const message = String((error && error.message) || error || '');
  return message.includes('-504003')
    || message.includes('timed out')
    || message.includes('识别超时');
}

Page({
  data: {
    mode: 'photo',
    pageTitle: '拍照导入',
    panelTitle: '',
    panelDesc: '',
    textLabel: '',
    textPlaceholder: '',
    sceneOptions: ['结婚', '生子', '乔迁', '寿宴', '升学', '生日', '其他'],
    batchForm: {
      scene: '结婚',
      date: ''
    },
    selectedImage: '',
    fileName: '',
    importText: '',
    parsedRecords: [],
    totalAmount: '0.00',
    voiceReady: false,
    isRecording: false,
    isTranscribing: false,
    isPhotoRecognizing: false,
    isPressingVoice: false,
    recordButtonText: '长按开始说话'
  },

  onLoad(options) {
    const today = formatDate(new Date());
    const mode = options.mode || 'photo';

    this.setData({
      'batchForm.date': today
    });

    this.applyMode(mode);
  },

  onUnload() {
    this.stopRecord();
  },

  applyMode(mode) {
    const modeConfig = {
      photo: {
        pageTitle: '拍照导入',
        panelTitle: '拍照上传礼单',
        panelDesc: '支持拍照或从相册选择礼单照片，再结合下方文本快速整理记录。',
        textLabel: '礼单文本',
        textPlaceholder: '请输入或粘贴礼单内容，例如：张三500元\n李四1000元'
      },
      voice: {
        pageTitle: '语音录入',
        panelTitle: '连续语音识别',
        panelDesc: '长按说话自动转文字；若识别失败，可直接粘贴语音转写内容导入。',
        textLabel: '识别结果',
        textPlaceholder: '例如：张三五百，李四两千'
      },
      excel: {
        pageTitle: 'Excel导入',
        panelTitle: '粘贴表格内容',
        panelDesc: '支持直接粘贴从 Excel 复制的多行内容，或选择 CSV 文件导入。',
        textLabel: '表格内容',
        textPlaceholder: '姓名\t金额\t备注\n张三\t500\t大学室友'
      }
    }[mode] || {};

    this.setData({
      mode,
      ...modeConfig
    });

    wx.setNavigationBarTitle({
      title: modeConfig.pageTitle || '批量导入'
    });

    if (mode === 'voice') {
      this.initVoiceManager();
    }
  },

  initVoiceManager() {
    if (recordManager) {
      this.setData({ voiceReady: true });
      return;
    }

    try {
      recordManager = wx.getRecorderManager();

      recordManager.onStart(() => {
        this.recordStartPending = false;
        this.setData({
          isRecording: true,
          isTranscribing: false,
          recordButtonText: '松开结束录音'
        });
        wx.vibrateShort({
          type: 'light'
        });
      });

      recordManager.onStop((res = {}) => {
        const tempFilePath = res.tempFilePath || '';
        this.recordStartPending = false;
        this.setData({
          isRecording: false,
          recordButtonText: '长按开始说话'
        });

        if (!tempFilePath) {
          info('录音文件获取失败');
          return;
        }

        this.handleRecordedAudio(tempFilePath);
      });

      recordManager.onError((res) => {
        this.recordStartPending = false;
        this.setData({
          isRecording: false,
          isTranscribing: false,
          recordButtonText: '长按开始说话'
        });

        info(res.msg || '语音识别失败');
      });

      this.setData({
        voiceReady: true
      });
    } catch (error) {
      this.setData({
        voiceReady: false
      });
    }
  },

  startRecord() {
    if (this.data.mode !== 'voice') {
      return;
    }

    if (this.data.isRecording) {
      return;
    }

    if (this.data.isTranscribing) {
      info('正在识别上一段语音，请稍候');
      return;
    }

    if (!this.data.voiceReady || !recordManager) {
      wx.showModal({
        title: '语音能力未就绪',
        content: '当前设备暂不可录音，已保留手动粘贴语音转写内容的导入方式。',
        showCancel: false
      });
      return;
    }

    this.setData({
      isPressingVoice: true,
      recordButtonText: '准备录音...'
    });
    this.recordStartPending = true;

    wx.authorize({
      scope: 'scope.record',
      success: () => {
        if (!this.data.isPressingVoice) {
          this.recordStartPending = false;
          this.setData({
            recordButtonText: '长按开始说话'
          });
          return;
        }

        recordManager.start({
          duration: 30000,
          sampleRate: 16000,
          numberOfChannels: 1,
          encodeBitRate: 96000,
          format: 'mp3'
        });
      },
      fail: () => {
        this.recordStartPending = false;
        this.setData({
          isPressingVoice: false,
          recordButtonText: '长按开始说话'
        });
        wx.showToast({
          title: '请允许录音权限后重试',
          icon: 'none'
        });
      }
    });
  },

  async handleRecordedAudio(filePath) {
    this.setData({
      isTranscribing: true,
      recordButtonText: '语音识别中...'
    });

    try {
      const text = await transcribeAudio(filePath, { language: 'zh' });
      const transcript = String(text || '').trim();

      if (!transcript) {
        info('没有识别到语音内容');
        return;
      }

      const mergedText = [this.data.importText, transcript].filter(Boolean).join('\n');
      this.setData({
        importText: mergedText
      });
      this.applyTextImport(true);
    } catch (error) {
      info((error && error.message) || '语音识别失败，请改为手动粘贴转写文本');
    } finally {
      this.setData({
        isTranscribing: false,
        recordButtonText: '长按开始说话'
      });
    }
  },

  stopRecord() {
    this.setData({
      isPressingVoice: false
    });

    if (this.recordStartPending && !this.data.isRecording) {
      this.recordStartPending = false;
      this.setData({
        recordButtonText: '长按开始说话'
      });
      return;
    }

    if (recordManager && this.data.isRecording) {
      recordManager.stop();
    }
  },

  noop() {},

  choosePhoto() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['camera', 'album'],
      success: async (res) => {
        const imagePath = res.tempFiles[0].tempFilePath;
        const compressedPath = await compressImageFile(imagePath);

        this.setData({
          selectedImage: compressedPath || imagePath
        });

        this.recognizeSelectedPhoto();
      }
    });
  },

  async recognizeSelectedPhoto() {
    if (!this.data.selectedImage) {
      info('请先选择图片');
      return;
    }

    if (this.data.isPhotoRecognizing) {
      return;
    }

    this.setData({
      isPhotoRecognizing: true
    });
    showLoading('图片识别中...');

    try {
      const recognizedText = await recognizePhoto(this.data.selectedImage);
      const cleanedText = String(recognizedText || '').trim();

      if (!cleanedText) {
        info('未识别到有效礼单内容');
        return;
      }

      this.setData({
        importText: cleanedText
      });
      this.applyTextImport(true);
      success(`已识别 ${this.data.parsedRecords.length} 条`);
    } catch (error) {
      const message = String((error && error.message) || '');
      if (isRecognizeTimeoutError(error)) {
        wx.showModal({
          title: '识别超时',
          content: '当前识别耗时较长，已保留图片。你可以一键重试，或先手动补录文本。',
          confirmText: '一键重试',
          cancelText: '手动补录',
          success: (res) => {
            if (res.confirm) {
              this.recognizeSelectedPhoto();
              return;
            }
            info('已保留图片，请在下方文本框手动补录后解析');
          }
        });
      } else {
        info(message || '图片识别失败，请改为手动补充文本');
      }
    } finally {
      hideLoading();
      this.setData({
        isPhotoRecognizing: false
      });
    }
  },

  previewPhoto() {
    if (!this.data.selectedImage) {
      return;
    }

    wx.previewImage({
      current: this.data.selectedImage,
      urls: [this.data.selectedImage]
    });
  },

  chooseExcelFile() {
    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: ['csv', 'txt', 'xls', 'xlsx'],
      success: (res) => {
        const file = res.tempFiles[0];
        const fileName = file.name || '';
        const lowerName = fileName.toLowerCase();

        this.setData({ fileName });

        if (lowerName.endsWith('.xls') || lowerName.endsWith('.xlsx')) {
          wx.showModal({
            title: '请复制表格内容导入',
            content: '当前版本支持粘贴 Excel 中复制的表格内容，或选择 CSV 文件导入。',
            showCancel: false
          });
          return;
        }

        wx.getFileSystemManager().readFile({
          filePath: file.path,
          encoding: 'utf8',
          success: ({ data }) => {
            this.setData({
              importText: data
            });
            this.applyTextImport(false);
          },
          fail: () => {
            info('文件读取失败');
          }
        });
      }
    });
  },

  pasteFromClipboard() {
    wx.getClipboardData({
      success: (res) => {
        this.setData({
          importText: res.data || ''
        });
        this.applyTextImport(false);
      }
    });
  },

  copyTemplate() {
    const template = '姓名\t金额\t备注\n张三\t500\t大学室友\n李四\t1000\t同事';

    wx.setClipboardData({
      data: template,
      success: () => {
        wx.showToast({
          title: '模板已复制',
          icon: 'success'
        });
      }
    });
  },

  onTextInput(e) {
    this.setData({
      importText: e.detail.value
    });
  },

  applyTextImport(silent) {
    const isSilent = typeof silent === 'boolean' ? silent : false;
    const parser = this.data.mode === 'excel' ? parseTabularText : parseVoiceText;
    const parsedRecords = parser(this.data.importText);

    this.setParsedRecords(parsedRecords);

    if (!isSilent) {
      wx.showToast({
        title: parsedRecords.length ? `解析到 ${parsedRecords.length} 条记录` : '未识别到有效记录',
        icon: 'none'
      });
    }
  },

  setParsedRecords(records) {
    const totalAmount = formatAmount(records.reduce((sum, item) => {
      return sum + Number(item.amount || 0);
    }, 0));

    this.setData({
      parsedRecords: records,
      totalAmount
    });
  },

  addManualRecord() {
    this.setParsedRecords([...this.data.parsedRecords, createEmptyImportedRecord()]);
  },

  removeImportedRecord(e) {
    const index = Number(e.currentTarget.dataset.index);
    const parsedRecords = [...this.data.parsedRecords];
    parsedRecords.splice(index, 1);
    this.setParsedRecords(parsedRecords);
  },

  updateRecordName(e) {
    const index = Number(e.currentTarget.dataset.index);
    this.setData({
      [`parsedRecords[${index}].name`]: e.detail.value
    });
  },

  updateRecordAmount(e) {
    const index = Number(e.currentTarget.dataset.index);
    const value = e.detail.value;

    this.setData({
      [`parsedRecords[${index}].amount`]: value
    });

    const totalAmount = this.data.parsedRecords.reduce((sum, item, currentIndex) => {
      const currentAmount = currentIndex === index ? Number(value || 0) : Number(item.amount || 0);
      return sum + currentAmount;
    }, 0);

    this.setData({ totalAmount: formatAmount(totalAmount) });
  },

  updateRecordRemark(e) {
    const index = Number(e.currentTarget.dataset.index);
    this.setData({
      [`parsedRecords[${index}].remark`]: e.detail.value
    });
  },

  onSceneChange(e) {
    const scene = this.data.sceneOptions[e.detail.value];
    this.setData({
      'batchForm.scene': scene
    });
  },

  onDateChange(e) {
    this.setData({
      'batchForm.date': e.detail.value
    });
  },

  async saveImportedRecords() {
    const validRecords = this.data.parsedRecords
      .map((item) => ({
        name: String(item.name || '').trim(),
        amount: Number(item.amount || 0),
        remark: String(item.remark || '').trim()
      }))
      .filter((item) => item.name && item.amount > 0);

    if (!validRecords.length) {
      info('请先整理至少一条有效记录');
      return;
    }

    try {
      showLoading('导入中...');
      await saveBatchRecords(validRecords.map((item) => ({
        ...item,
        type: 'income',
        scene: this.data.batchForm.scene,
        date: this.data.batchForm.date
      })));
    } catch (error) {
      hideLoading();
      info('导入失败，请稍后重试');
      return;
    }
    hideLoading();

    success(`已导入 ${validRecords.length} 条`);

    setTimeout(() => {
      wx.switchTab({
        url: '/pages/list/index'
      });
    }, 1200);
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
