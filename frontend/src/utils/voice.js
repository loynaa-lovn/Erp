/**
 * 语音输入工具
 * H5：优先使用浏览器 Web Speech API（实时识别，无需上传）
 * 小程序 / App / 不支持语音识别的浏览器：录音后上传 FastAPI 识别
 */
import { uploadSpeech } from './ai';

let webRecognition = null;
let recorder = null;
let recorderHandlers = { onStop: null, onError: null };

/** 当前环境是否支持浏览器语音识别 */
export function webSpeechSupported() {
  // #ifdef H5
  return typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  // #endif
  // #ifndef H5
  return false;
  // #endif
}

/** 开始浏览器语音识别 */
export function startWebSpeech({ onResult, onError, onEnd }) {
  // #ifdef H5
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    onError && onError('当前浏览器不支持语音识别，请使用 Chrome / Edge 或改用录音识别');
    return;
  }
  try {
    webRecognition = new SpeechRecognition();
    webRecognition.lang = 'zh-CN';
    webRecognition.interimResults = false;
    webRecognition.continuous = false;

    webRecognition.onresult = (event) => {
      let text = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        if (event.results[i].isFinal) text += event.results[i][0].transcript;
      }
      if (text.trim() && onResult) onResult(text.trim());
    };
    webRecognition.onerror = (event) => {
      const message =
        event.error === 'not-allowed'
          ? '麦克风权限被拒绝，请在浏览器设置中允许访问麦克风'
          : `语音识别失败：${event.error}`;
      onError && onError(message);
    };
    webRecognition.onend = () => {
      webRecognition = null;
      onEnd && onEnd();
    };
    webRecognition.start();
  } catch (e) {
    onError && onError('语音识别启动失败，请重试');
  }
  // #endif
}

/** 停止浏览器语音识别 */
export function stopWebSpeech() {
  // #ifdef H5
  try {
    if (webRecognition) webRecognition.stop();
  } catch (e) {
    // 忽略停止异常
  }
  // #endif
}

/** 初始化录音管理器（小程序 / App） */
function ensureRecorder() {
  if (recorder) return recorder;
  recorder = uni.getRecorderManager();
  recorder.onStop((res) => {
    if (recorderHandlers.onStop) recorderHandlers.onStop(res);
  });
  recorder.onError((err) => {
    if (recorderHandlers.onError) recorderHandlers.onError(err);
  });
  return recorder;
}

/** 开始录音，停止后通过 onStop 回调拿到临时文件路径 */
export function startRecorder(handlers) {
  ensureRecorder();
  recorderHandlers = handlers || {};
  recorder.start({
    duration: 60000,
    sampleRate: 16000,
    numberOfChannels: 1,
    encodeBitRate: 96000,
    format: 'mp3'
  });
}

/** 停止录音 */
export function stopRecorder() {
  if (recorder) recorder.stop();
}

/**
 * 录音停止后上传识别
 * @returns {Promise<string>} 识别文本
 */
export function recognizeRecord(tempFilePath) {
  return uploadSpeech(tempFilePath);
}

/** 清理资源 */
export function disposeVoice() {
  stopWebSpeech();
}