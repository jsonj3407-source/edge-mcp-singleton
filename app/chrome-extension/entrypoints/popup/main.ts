import { createApp } from 'vue';
import { NativeMessageType } from 'edge-mcp-shared';
import './style.css';
// 引入界面主题样式
import '../sidepanel/styles/ui-theme.css';
import { preloadUiTheme } from '../sidepanel/composables/useUiTheme';
import App from './App.vue';

// 在Vue挂载前预加载主题，防止主题闪烁
preloadUiTheme().then(() => {
  // Trigger ensure native connection (fire-and-forget, don't block UI mounting)
  void chrome.runtime.sendMessage({ type: NativeMessageType.ENSURE_NATIVE }).catch(() => {
    // Silent failure - background will handle reconnection
  });
  createApp(App).mount('#app');
});
