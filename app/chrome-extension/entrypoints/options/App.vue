<template>
  <div class="page">
    <header class="topbar">
      <div class="brand-lockup">
        <BrandMark class="brand-lockup__mark" />
        <div>
          <p class="brand-lockup__product">Edge MCP</p>
          <h1>{{ m('userscriptsManagerTitle') }}</h1>
        </div>
      </div>
      <div class="switch">
        <label>
          <input type="checkbox" v-model="emergencyDisabled" @change="saveEmergency" />
          <span>{{ m('emergencySwitchLabel') }}</span>
        </label>
      </div>
    </header>

    <main class="options-layout">
      <section class="create panel">
        <div class="section-heading">
          <h2>{{ m('createRunSectionTitle') }}</h2>
          <p>定义脚本匹配范围与执行时机。</p>
        </div>
        <div class="grid">
          <label>
            {{ m('nameLabel') }}
            <input v-model="form.name" :placeholder="m('placeholderOptional')" />
          </label>
          <label>
            {{ m('runAtLabel') }}
            <select v-model="form.runAt">
              <option value="auto">{{ m('runAtAuto') }}</option>
              <option value="document_start">{{ m('runAtDocumentStart') }}</option>
              <option value="document_end">{{ m('runAtDocumentEnd') }}</option>
              <option value="document_idle">{{ m('runAtDocumentIdle') }}</option>
            </select>
          </label>
          <label>
            {{ m('worldLabel') }}
            <select v-model="form.world">
              <option value="auto">{{ m('worldAuto') }}</option>
              <option value="ISOLATED">{{ m('worldIsolated') }}</option>
              <option value="MAIN">{{ m('worldMain') }}</option>
            </select>
          </label>
          <label>
            {{ m('modeLabel') }}
            <select v-model="form.mode">
              <option value="auto">{{ m('modeAuto') }}</option>
              <option value="persistent">{{ m('modePersistent') }}</option>
              <option value="css">{{ m('modeCss') }}</option>
              <option value="once">{{ m('modeOnce') }}</option>
            </select>
          </label>
          <label>
            {{ m('allFramesLabel') }}
            <input type="checkbox" v-model="form.allFrames" />
          </label>
          <label>
            {{ m('persistLabel') }}
            <input type="checkbox" v-model="form.persist" />
          </label>
          <label>
            {{ m('dnrFallbackLabel') }}
            <input type="checkbox" v-model="form.dnrFallback" />
          </label>
        </div>
        <label>
          {{ m('matchesInputLabel') }}
          <input v-model="form.matches" :placeholder="m('placeholderMatchesExample')" />
        </label>
        <label>
          {{ m('excludesInputLabel') }}
          <input v-model="form.excludes" :placeholder="m('placeholderOptional')" />
        </label>
        <label>
          {{ m('tagsInputLabel') }}
          <input v-model="form.tags" :placeholder="m('placeholderOptional')" />
        </label>
        <label>
          {{ m('scriptLabel') }}
          <textarea v-model="form.script" :placeholder="m('placeholderScriptHint')" rows="8" />
        </label>
        <div class="row">
          <button :disabled="submitting" @click="apply('auto')">{{ m('applyButton') }}</button>
          <button :disabled="submitting" @click="apply('once')">{{ m('runOnceButton') }}</button>
          <span class="hint" v-if="lastResult">{{ lastResult }}</span>
        </div>
      </section>

      <section class="filters panel">
        <div class="section-heading">
          <h2>{{ m('listSectionTitle') }}</h2>
          <p>筛选、启停并导出现有脚本。</p>
        </div>
        <div class="grid">
          <label>
            {{ m('queryLabel') }}
            <input v-model="filters.query" @input="reload()" />
          </label>
          <label>
            {{ m('statusLabel') }}
            <select v-model="filters.status" @change="reload()">
              <option value="">{{ m('statusAll') }}</option>
              <option value="enabled">{{ m('statusEnabled') }}</option>
              <option value="disabled">{{ m('statusDisabled') }}</option>
            </select>
          </label>
          <label>
            {{ m('domainLabel') }}
            <input
              v-model="filters.domain"
              @input="reload()"
              :placeholder="m('placeholderDomainHint')"
            />
          </label>
        </div>
        <div class="row">
          <button @click="exportAll">{{ m('exportAllButton') }}</button>
        </div>
        <table class="table">
          <thead>
            <tr>
              <th>{{ m('tableHeaderName') }}</th>
              <th>{{ m('statusLabel') }}</th>
              <th>{{ m('tableHeaderWorld') }}</th>
              <th>{{ m('tableHeaderRunAt') }}</th>
              <th>{{ m('tableHeaderUpdated') }}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="items.length === 0">
              <td colspan="6" class="empty-state">暂无匹配脚本</td>
            </tr>
            <tr v-for="it in items" :key="it.id">
              <td>{{ it.name || it.id }}</td>
              <td>
                <label>
                  <input type="checkbox" :checked="it.status === 'enabled'" @change="toggle(it)" />
                  {{ it.status }}
                </label>
              </td>
              <td>{{ it.world }}</td>
              <td>{{ it.runAt }}</td>
              <td>{{ formatTime(it.updatedAt) }}</td>
              <td class="actions">
                <button @click="remove(it)">{{ m('deleteButton') }}</button>
              </td>
            </tr>
          </tbody>
        </table>
      </section>
    </main>

    <!-- Flow Editor removed: unified to Builder in Popup -->
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { TOOL_NAMES } from 'edge-mcp-shared';
import { STORAGE_KEYS } from '@/common/constants';
import BrandMark from '../shared/components/BrandMark.vue';

type ListItem = {
  id: string;
  name?: string;
  status: 'enabled' | 'disabled';
  world: 'ISOLATED' | 'MAIN';
  runAt: 'document_start' | 'document_end' | 'document_idle';
  updatedAt: number;
};

const emergencyDisabled = ref(false);
const items = ref<ListItem[]>([]);
const filters = ref({ query: '', status: '', domain: '' });

const form = ref({
  name: '',
  runAt: 'auto',
  world: 'auto',
  mode: 'auto',
  allFrames: true,
  persist: true,
  dnrFallback: true,
  script: '',
  matches: '',
  excludes: '',
  tags: '',
});

const submitting = ref(false);
const lastResult = ref('');

function formatTime(ts?: number) {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleString();
  } catch {
    return String(ts);
  }
}

async function saveEmergency() {
  await globalThis.chrome?.storage?.local.set({
    [STORAGE_KEYS.USERSCRIPTS_DISABLED]: emergencyDisabled.value,
  });
}

async function loadEmergency() {
  const v = await globalThis.chrome?.storage?.local.get([STORAGE_KEYS.USERSCRIPTS_DISABLED] as any);
  emergencyDisabled.value = !!v[STORAGE_KEYS.USERSCRIPTS_DISABLED];
}

async function callTool(name: string, args: any) {
  const res = await globalThis.chrome?.runtime?.sendMessage({
    type: 'call_tool',
    name,
    args,
  } as any);
  if (!res || !res.success) throw new Error(res?.error || 'call failed');
  return res.result;
}

async function reload() {
  const result = await callTool(TOOL_NAMES.BROWSER.USERSCRIPT, {
    action: 'list',
    args: { ...filters.value },
  });
  try {
    const txt = (result?.content?.[0]?.text as string) || '{}';
    const data = JSON.parse(txt);
    items.value = data.items || [];
  } catch (e) {
    console.warn('parse list failed', e);
  }
}

async function apply(mode: 'auto' | 'once') {
  if (!form.value.script.trim()) return;
  submitting.value = true;
  lastResult.value = '';
  try {
    const args: any = {
      script: form.value.script,
      name: form.value.name || undefined,
      runAt: form.value.runAt as any,
      world: form.value.world as any,
      allFrames: !!form.value.allFrames,
      persist: !!form.value.persist,
      dnrFallback: !!form.value.dnrFallback,
      mode,
    };
    if (form.value.matches.trim())
      args.matches = form.value.matches.split(',').map((s) => s.trim());
    if (form.value.excludes.trim())
      args.excludes = form.value.excludes.split(',').map((s) => s.trim());
    if (form.value.tags.trim()) args.tags = form.value.tags.split(',').map((s) => s.trim());

    const result = await callTool(TOOL_NAMES.BROWSER.USERSCRIPT, { action: 'create', args });
    lastResult.value = (result?.content?.[0]?.text as string) || '';
    await reload();
  } catch (e: any) {
    lastResult.value = 'Error: ' + (e?.message || String(e));
  } finally {
    submitting.value = false;
  }
}

async function toggle(it: ListItem) {
  try {
    await callTool(TOOL_NAMES.BROWSER.USERSCRIPT, {
      action: it.status === 'enabled' ? 'disable' : 'enable',
      args: { id: it.id },
    });
    await reload();
  } catch (e) {
    console.warn('toggle failed', e);
  }
}

async function remove(it: ListItem) {
  try {
    await callTool(TOOL_NAMES.BROWSER.USERSCRIPT, { action: 'remove', args: { id: it.id } });
    await reload();
  } catch (e) {
    console.warn('remove failed', e);
  }
}

async function exportAll() {
  try {
    const res = await callTool(TOOL_NAMES.BROWSER.USERSCRIPT, { action: 'export', args: {} });
    const txt = (res?.content?.[0]?.text as string) || '{}';
    const blob = new Blob([txt], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    await globalThis.chrome?.downloads?.download({
      url,
      filename: 'userscripts-export.json',
      saveAs: true,
    } as any);
    URL.revokeObjectURL(url);
  } catch (e) {
    console.warn('export failed', e);
  }
}

onMounted(async () => {
  await loadEmergency();
  await reload();
});

function m(key: string, substitutions?: string | string[]) {
  const msg = (globalThis.chrome?.i18n?.getMessage(key, substitutions as any) || '').trim();
  return msg || key;
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  color: #18201f;
  background: #f4f7f6;
  font-family:
    ui-sans-serif,
    system-ui,
    -apple-system,
    'Segoe UI',
    sans-serif;
}

.topbar {
  min-height: 72px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding: 12px clamp(20px, 4vw, 56px);
  background: rgba(255, 255, 255, 0.94);
  border-bottom: 1px solid #dce5e2;
  backdrop-filter: blur(14px);
}

.brand-lockup {
  display: flex;
  align-items: center;
  gap: 12px;
}

.brand-lockup__mark {
  width: 42px;
  height: 42px;
  flex: 0 0 auto;
}

.brand-lockup__product {
  margin: 0 0 2px;
  color: #397f6c;
  font:
    650 11px/1.2 ui-monospace,
    SFMono-Regular,
    Consolas,
    monospace;
}

h1,
h2,
p {
  margin: 0;
}

h1 {
  font-size: 17px;
  line-height: 1.2;
  letter-spacing: 0;
}

.options-layout {
  width: min(1180px, calc(100% - 40px));
  display: grid;
  gap: 18px;
  margin: 0 auto;
  padding: 28px 0 48px;
}

.panel {
  background: #fff;
  border: 1px solid #dce5e2;
  border-radius: 10px;
  padding: 22px;
  box-shadow: 0 10px 32px -28px rgba(20, 32, 30, 0.55);
}

.section-heading {
  display: grid;
  gap: 4px;
  margin-bottom: 18px;
}

.section-heading h2 {
  font-size: 16px;
  line-height: 1.3;
}

.section-heading p {
  color: #687673;
  font-size: 12px;
}

.grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}

label {
  display: flex;
  flex-direction: column;
  font-size: 12px;
  font-weight: 600;
  gap: 6px;
}

input,
select,
textarea {
  min-height: 38px;
  color: #18201f;
  background: #fbfcfc;
  border: 1px solid #cfdad7;
  border-radius: 7px;
  padding: 8px 10px;
  font: 500 12px/1.4 inherit;
}

input:focus,
select:focus,
textarea:focus {
  outline: 0;
  border-color: #4f9e88;
  box-shadow: 0 0 0 3px rgba(79, 158, 136, 0.16);
}

textarea {
  resize: vertical;
}

.row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
}

button {
  min-height: 36px;
  background: #397f6c;
  color: #fff;
  border: 1px solid #397f6c;
  padding: 8px 13px;
  border-radius: 7px;
  font-size: 12px;
  font-weight: 650;
  cursor: pointer;
  transition:
    background 140ms ease,
    transform 140ms ease;
}

button:hover {
  background: #2f6e5e;
}

button:active {
  transform: translateY(1px);
}

button:focus-visible {
  outline: 2px solid #397f6c;
  outline-offset: 2px;
}

button:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

.hint {
  color: #52615e;
  font-size: 12px;
}

.table {
  width: 100%;
  border-collapse: collapse;
  margin-top: 14px;
}

.table th,
.table td {
  border-bottom: 1px solid #e3eae8;
  text-align: left;
  padding: 10px 8px;
  font-size: 12px;
}

.table th {
  color: #687673;
  background: #f7f9f8;
  font-weight: 650;
}

.actions {
  text-align: right;
}

.switch input {
  min-height: auto;
  accent-color: #397f6c;
}

.switch label {
  flex-direction: row;
  align-items: center;
}

.empty-state {
  height: 96px;
  color: #71807d;
  text-align: center !important;
}

@media (max-width: 960px) {
  .grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .topbar {
    align-items: flex-start;
    flex-direction: column;
    gap: 12px;
  }

  .options-layout {
    width: min(100% - 24px, 1180px);
    padding-top: 16px;
  }

  .panel {
    padding: 16px;
  }

  .grid {
    grid-template-columns: 1fr;
  }

  .table {
    display: block;
    overflow-x: auto;
  }
}

@media (prefers-reduced-motion: reduce) {
  button {
    transition: none;
  }
}
</style>

<style>
html,
body,
#app {
  min-height: 100%;
  margin: 0;
}

* {
  box-sizing: border-box;
}
</style>
