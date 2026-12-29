<script setup>
import { nextTick, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { aiChat, aiGenerate, getAiHealth, getSuggestions } from '../../utils/ai';
import { checkAuth } from '../../utils/guard';
import VoiceButton from '../../components/VoiceButton.vue';

const messages = ref([
  {
    role: 'assistant',
    content:
      '你好，我是 ERP 智能业务助手。你可以问我：本月订单总额是多少、哪些商品库存不足、商品销量排行，也可以让我生成客户回访话术、库存分析报告或订单备注。支持点击麦克风语音提问。'
  }
]);
const input = ref('');
const sending = ref(false);
const scrollInto = ref('');
const aiHealth = ref(null);

const localSuggestions = [
  '本月订单总额是多少？',
  '哪些商品库存不足？',
  '商品销量排行前五名',
  '待审核订单有多少？',
  '如何新建入库单？',
  '系统有哪些角色权限？'
];
const suggestions = ref(localSuggestions);

const generateTools = [
  { type: 'customer_script', label: '客户回访话术' },
  { type: 'inventory_report', label: '库存分析报告' },
  { type: 'order_remark', label: '订单备注' },
  { type: 'business_advice', label: '业务异常分析' }
];

onLoad(async () => {
  if (!checkAuth('ai:use')) return;
  try {
    const [health, remoteSuggestions] = await Promise.all([
      getAiHealth(),
      getSuggestions().catch(() => null)
    ]);
    aiHealth.value = health;
    if (remoteSuggestions && remoteSuggestions.length) suggestions.value = remoteSuggestions;
  } catch (e) {
    aiHealth.value = null;
  }
});

function scrollToBottom() {
  nextTick(() => {
    scrollInto.value = `msg-${messages.value.length - 1}`;
  });
}

function pushMessage(role, content) {
  messages.value.push({ role, content });
  scrollToBottom();
}

async function sendMessage() {
  const text = input.value.trim();
  if (!text) return;
  if (sending.value) return;

  const history = messages.value.slice(-6).map((item) => ({ role: item.role, content: item.content }));
  pushMessage('user', text);
  input.value = '';
  sending.value = true;
  try {
    const res = await aiChat(text, history);
    pushMessage('assistant', res.answer || '暂时没有获取到答案，请换个问法试试。');
  } catch (e) {
    pushMessage('assistant', `抱歉，AI 服务暂时不可用：${e.message}`);
  } finally {
    sending.value = false;
  }
}

function ask(question) {
  if (sending.value) return;
  input.value = question;
  sendMessage();
}

function onVoiceResult(text) {
  input.value = text;
  uni.showToast({ title: '语音识别完成', icon: 'none' });
}

async function generate(type, label) {
  if (sending.value) return;
  const context = input.value.trim();
  pushMessage('user', `请帮我生成「${label}」${context ? `，补充要求：${context}` : ''}`);
  input.value = '';
  sending.value = true;
  try {
    const res = await aiGenerate(type, context);
    pushMessage('assistant', res.content);
  } catch (e) {
    pushMessage('assistant', `生成失败：${e.message}`);
  } finally {
    sending.value = false;
  }
}

function clearChat() {
  messages.value = [
    {
      role: 'assistant',
      content: '对话已清空。你可以继续查询业务数据或生成业务文本。'
    }
  ];
}
</script>

<template>
  <view class="chat-page">
    <view class="chat-header">
      <view class="flex">
        <view class="status-dot" :class="{ online: !!aiHealth }"></view>
        <text class="small">{{ aiHealth ? 'AI 服务在线' : 'AI 服务未连接' }}</text>
        <text v-if="aiHealth" class="tag tag-blue ml8">
          {{ aiHealth.llm_enabled ? aiHealth.llm_model : '规则引擎' }}
        </text>
      </view>
      <text class="small muted" @click="clearChat">清空对话</text>
    </view>

    <scroll-view scroll-y class="chat-list" :scroll-into-view="scrollInto" :scroll-with-animation="true">
      <view v-for="(msg, index) in messages" :key="index" :id="`msg-${index}`" class="msg" :class="msg.role">
        <view>
          <view class="msg-role">{{ msg.role === 'user' ? '我' : 'AI 助手' }}</view>
          <view class="msg-bubble">{{ msg.content }}</view>
        </view>
      </view>
      <view v-if="sending" class="msg ai">
        <view>
          <view class="msg-role">AI 助手</view>
          <view class="msg-bubble">正在分析业务数据...</view>
        </view>
      </view>
    </scroll-view>

    <view class="chat-tools">
      <scroll-view scroll-x class="suggestion-scroll">
        <view class="suggestion-row">
          <view v-for="q in suggestions" :key="q" class="suggestion-chip" @click="ask(q)">{{ q }}</view>
        </view>
      </scroll-view>
      <scroll-view scroll-x class="suggestion-scroll">
        <view class="suggestion-row">
          <view
            v-for="tool in generateTools"
            :key="tool.type"
            class="suggestion-chip generate-chip"
            @click="generate(tool.type, tool.label)"
          >
            + {{ tool.label }}
          </view>
        </view>
      </scroll-view>
    </view>

    <view class="chat-input-bar">
      <VoiceButton round @result="onVoiceResult" />
      <input
        class="chat-input"
        v-model="input"
        placeholder="输入问题，或点击左侧麦克风语音提问"
        confirm-type="send"
        :adjust-position="true"
        @confirm="sendMessage"
      />
      <view class="chat-send" @click="sendMessage">{{ sending ? '...' : '发送' }}</view>
    </view>
  </view>
</template>

<style scoped>
.chat-page {
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--bg);
}

.chat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  background: #fff;
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #f79009;
  margin-right: 6px;
}

.status-dot.online {
  background: #12b76a;
}

.chat-list {
  flex: 1;
  height: 0;
  padding: 12px;
}

.chat-tools {
  flex-shrink: 0;
  background: #fff;
  border-top: 1px solid var(--border);
  padding: 4px 10px;
}

.suggestion-scroll {
  white-space: nowrap;
}

.suggestion-row {
  display: inline-flex;
  flex-wrap: nowrap;
}

.generate-chip {
  background: var(--primary-light);
  border-color: #d8e2ff;
  color: var(--primary);
}

.chat-input-bar {
  flex-shrink: 0;
}
</style>