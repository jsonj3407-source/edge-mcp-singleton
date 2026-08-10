<template>
  <header class="sidepanel-bar">
    <div class="sidepanel-brand" aria-label="Edge MCP Bridge">
      <BrandMark class="sidepanel-brand__mark" />
      <div class="sidepanel-brand__copy">
        <strong>Edge MCP</strong>
        <span>Browser tools</span>
      </div>
    </div>

    <nav class="sidepanel-tabs" aria-label="侧边栏功能">
      <button
        type="button"
        class="sidepanel-tab"
        :class="{ 'sidepanel-tab--active': activeTab === 'workflows' }"
        :aria-current="activeTab === 'workflows' ? 'page' : undefined"
        @click="selectTab('workflows')"
      >
        <i-lucide-workflow aria-hidden="true" />
        <span>工作流</span>
      </button>
      <button
        type="button"
        class="sidepanel-tab"
        :class="{ 'sidepanel-tab--active': activeTab === 'element-markers' }"
        :aria-current="activeTab === 'element-markers' ? 'page' : undefined"
        @click="selectTab('element-markers')"
      >
        <i-lucide-tags aria-hidden="true" />
        <span>元素标注</span>
      </button>
    </nav>
  </header>
</template>

<script lang="ts" setup>
import BrandMark from '../../shared/components/BrandMark.vue';

type TabType = 'workflows' | 'element-markers';

defineProps<{
  activeTab: TabType;
}>();

const emit = defineEmits<{
  (event: 'change', tab: TabType): void;
}>();

function selectTab(tab: TabType) {
  emit('change', tab);
}
</script>

<style scoped>
.sidepanel-bar {
  min-height: 58px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 12px;
  background: var(--ac-header-bg);
  border-bottom: 1px solid var(--ac-header-border);
  backdrop-filter: blur(14px);
  flex: 0 0 auto;
}

.sidepanel-brand {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}

.sidepanel-brand__mark {
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
}

.sidepanel-brand__copy {
  display: grid;
  min-width: 0;
  line-height: 1.1;
}

.sidepanel-brand__copy strong {
  color: var(--ac-text);
  font: 650 13px/1.2 var(--ac-font-heading);
  letter-spacing: 0;
}

.sidepanel-brand__copy span {
  margin-top: 3px;
  color: var(--ac-text-subtle);
  font: 500 10px/1.2 var(--ac-font-mono);
}

.sidepanel-tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 3px;
  background: var(--ac-surface-muted);
  border: 1px solid var(--ac-border);
  border-radius: var(--ac-radius-inner);
}

.sidepanel-tab {
  min-height: 34px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 0 10px;
  color: var(--ac-text-muted);
  background: transparent;
  border: 0;
  border-radius: 6px;
  font: 600 12px/1 var(--ac-font-body);
  white-space: nowrap;
  cursor: pointer;
  transition:
    color var(--ac-motion-fast) ease,
    background var(--ac-motion-fast) ease,
    transform var(--ac-motion-fast) ease;
}

.sidepanel-tab svg {
  width: 15px;
  height: 15px;
}

.sidepanel-tab:hover {
  color: var(--ac-text);
  background: var(--ac-hover-bg-subtle);
}

.sidepanel-tab:active {
  transform: translateY(1px);
}

.sidepanel-tab--active {
  color: var(--ac-text);
  background: var(--ac-surface);
  box-shadow: var(--ac-shadow-card);
}

.sidepanel-tab:focus-visible {
  outline: 2px solid var(--ac-focus-ring);
  outline-offset: 1px;
}

@media (max-width: 420px) {
  .sidepanel-brand__copy {
    display: none;
  }

  .sidepanel-tab {
    padding-inline: 8px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .sidepanel-tab {
    transition: none;
  }
}
</style>
