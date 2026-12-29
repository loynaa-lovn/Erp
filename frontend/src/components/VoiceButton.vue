<script setup>
import { computed, onUnmounted, ref } from 'vue';
import {
  disposeVoice,
  recognizeRecord,
  startRecorder,
  startWebSpeech,
  stopRecorder,
  stopWebSpeech,
  webSpeechSupported
} from '../utils/voice';

const props = defineProps({
  round: { type: Boolean, default: false },
  buttonText: { type: String, default: '语音输入' }
});
const emit = defineEmits(['result', 'error']);

const recording = ref(false);
const busy = ref(false);
const supported = webSpeechSupported();

const displayText = computed(() => {
  if (busy.value) return '识别中...';
  if (recording.value) return '点击结束';
  return props.buttonText;
});

function fail(message) {
  uni.showToast({ title: message, icon: 'none' });
  emit('error', message);
}

function start() {
  recording.value = true;
  if (supported) {
    startWebSpeech({
      onResult: (text) => emit('result', text),
      onError: (message) => {
        recording.value = false;
        fail(message);
      },
      onEnd: () => {
        recording.value = false;
      }
    });
    return;
  }

  // 小程序 / App / 不支持 Web Speech 的浏览器：录音后上传识别
  startRecorder({
    onStop: async (res) => {
      recording.value = false;
      busy.value = true;
      try {
        const text = await recognizeRecord(res.tempFilePath);
        emit('result', text);
      } catch (err) {
        emit('error', err.message);
      } finally {
        busy.value = false;
      }
    },
    onError: () => {
      recording.value = false;
      fail('录音失败，请检查麦克风权限');
    }
  });
}

function stop() {
  if (supported) stopWebSpeech();
  else stopRecorder();
  recording.value = false;
}

function toggle() {
  if (busy.value) return;
  if (recording.value) stop();
  else start();
}

onUnmounted(() => {
  disposeVoice();
});
</script>

<template>
  <view v-if="round" class="mic-btn" :class="{ recording }" @click="toggle">
    {{ busy ? '…' : recording ? '停' : '语' }}
  </view>
  <view
    v-else
    class="btn btn-sm"
    :class="recording ? 'btn-danger' : 'btn-ghost'"
    @click="toggle"
  >
    {{ displayText }}
  </view>
</template>