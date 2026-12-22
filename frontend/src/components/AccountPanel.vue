<script setup lang="ts">
/**
 * Online account: sign in / create account, online stats, and cloud save.
 * Shown only when this build has an API URL; guests can ignore it entirely.
 */
import { onMounted, ref } from 'vue'
import PixelButton from '@/components/PixelButton.vue'
import StatTile from '@/components/StatTile.vue'
import { account, isSignedIn, login, logout, refreshAccount, register } from '@/app/services/account'
import { apiRequest } from '@/app/services/api'
import { formatCount } from '@/app/services/format'
import { NAME_MAX_LENGTH, profile } from '@/app/services/profile'
import { applyCloudSave, cloud, fetchCloudSave, uploadCloudSave, type CloudSaveInfo } from '@/games/woodcutter/online'
import { describeFailure } from '@/app/services/scoreboard'

const emit = defineEmits<{ restored: [] }>()

const mode = ref<'login' | 'register'>('login')
const username = ref('')
const password = ref('')
const busy = ref(false)
const error = ref<string | null>(null)
const fieldErrors = ref<Record<string, string>>({})

interface OnlineStats {
  bestScore: number
  totalRuns: number
  totalChops: number
  rank: number | null
}
const stats = ref<OnlineStats | null>(null)
const statsError = ref<string | null>(null)

const syncMessage = ref<string | null>(null)
const syncError = ref(false)
const confirmRestore = ref<CloudSaveInfo | null>(null)

onMounted(async () => {
  if (!isSignedIn()) return
  await refreshAccount()
  if (isSignedIn()) await loadStats()
})

async function loadStats() {
  const res = await apiRequest<OnlineStats>('GET', '/profile/statistics')
  if (res.ok) {
    stats.value = res.data
    statsError.value = null
  } else statsError.value = describeFailure(res)
}

async function submit() {
  if (busy.value) return
  busy.value = true
  error.value = null
  fieldErrors.value = {}
  const res =
    mode.value === 'login'
      ? await login(username.value.trim(), password.value)
      : await register(username.value.trim(), password.value, profile.displayName || undefined)
  busy.value = false
  if (!res.ok) {
    error.value = res.code === 'offline' || res.code === 'rate_limited' ? describeFailure(res) : res.message
    fieldErrors.value = res.fields ?? {}
    return
  }
  password.value = ''
  cloud.revision = null
  await loadStats()
}

async function signOut() {
  await logout()
  stats.value = null
  cloud.revision = null
  cloud.updatedAt = null
  syncMessage.value = null
  confirmRestore.value = null
}

function say(message: string, isError = false) {
  syncMessage.value = message
  syncError.value = isError
}

async function upload() {
  busy.value = true
  const res = await uploadCloudSave()
  busy.value = false
  if (res.ok) say('Saved this device to the cloud.')
  else if (res.code === 'save_conflict') say('Another device saved since you last checked. Load the cloud save first, or try upload again to replace it.', true)
  else say(describeFailure(res), true)
}

async function startRestore() {
  busy.value = true
  const res = await fetchCloudSave()
  busy.value = false
  if (!res.ok) return say(describeFailure(res), true)
  if (!res.save.progress) return say('There is no cloud save yet. Upload this device first.', true)
  confirmRestore.value = res.save
  syncMessage.value = null
}

function finishRestore() {
  if (confirmRestore.value && applyCloudSave(confirmRestore.value)) {
    say('Cloud save loaded on this device.')
    emit('restored')
  }
  confirmRestore.value = null
}

function when(iso: string | null) {
  return iso ? new Date(iso).toLocaleString() : 'never'
}
</script>

<template>
  <div class="card account">
    <template v-if="isSignedIn() && account.user">
      <div class="signed-in">
        <div>
          <div class="who">{{ account.user.displayName }}</div>
          <div class="sub">Signed in as @{{ account.user.username }}</div>
        </div>
        <PixelButton variant="ghost" @click="signOut">Sign out</PixelButton>
      </div>

      <div v-if="stats" class="stats">
        <StatTile label="Online best" :value="formatCount(stats.bestScore)" accent />
        <StatTile label="Rank" :value="stats.rank ? `#${stats.rank}` : '-'" />
        <StatTile label="Verified runs" :value="formatCount(stats.totalRuns)" />
      </div>
      <p v-else-if="statsError" class="msg error">{{ statsError }}</p>
      <p class="sub"><RouterLink to="/leaderboard">Open the leaderboard</RouterLink></p>

      <h3 class="small-title">Cloud save</h3>
      <p class="sub">Copy your Gold, Soul, heroes, relics and records between devices. Last cloud save: {{ when(cloud.updatedAt) }}.</p>
      <div v-if="confirmRestore" class="confirm" role="alertdialog" aria-label="Replace progress on this device">
        <p>Replace this device's progress with the cloud save from {{ when(confirmRestore.updatedAt) }}? ({{ formatCount(confirmRestore.progress?.gold ?? 0) }} Gold, {{ formatCount(confirmRestore.progress?.soul ?? 0) }} Soul)</p>
        <div class="row">
          <PixelButton variant="danger" @click="finishRestore">Replace</PixelButton>
          <PixelButton variant="ghost" @click="confirmRestore = null">Cancel</PixelButton>
        </div>
      </div>
      <div v-else class="row">
        <PixelButton variant="secondary" :disabled="busy" @click="upload">Upload</PixelButton>
        <PixelButton variant="ghost" :disabled="busy" @click="startRestore">Load from cloud</PixelButton>
      </div>
      <p v-if="syncMessage" class="msg" :class="{ error: syncError }" aria-live="polite">{{ syncMessage }}</p>
    </template>

    <form v-else class="auth" @submit.prevent="submit">
      <div class="tabs" role="tablist">
        <button type="button" role="tab" :aria-selected="mode === 'login'" :class="{ on: mode === 'login' }" @click="mode = 'login'">Sign in</button>
        <button type="button" role="tab" :aria-selected="mode === 'register'" :class="{ on: mode === 'register' }" @click="mode = 'register'">Create account</button>
      </div>
      <p class="sub">An account is optional. It puts your verified scores on the leaderboard and lets you copy progress between devices.</p>
      <label for="acct-user">Username</label>
      <input id="acct-user" v-model="username" type="text" autocomplete="username" maxlength="20" required autocapitalize="off" spellcheck="false" />
      <p v-if="fieldErrors.username" class="msg error">{{ fieldErrors.username }}</p>
      <label for="acct-pass">Password</label>
      <input id="acct-pass" v-model="password" type="password" :autocomplete="mode === 'login' ? 'current-password' : 'new-password'" minlength="8" maxlength="128" required />
      <p v-if="fieldErrors.password" class="msg error">{{ fieldErrors.password }}</p>
      <p v-if="mode === 'register'" class="sub">3-20 letters, numbers or _. Password 8+ characters. Your display name ({{ profile.displayName || 'your username' }}, max {{ NAME_MAX_LENGTH }}) is shown on the leaderboard.</p>
      <p v-if="error" class="msg error" aria-live="polite">{{ error }}</p>
      <PixelButton type="submit" :disabled="busy">{{ busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account' }}</PixelButton>
    </form>
  </div>
</template>

<style scoped>
.card {
  background: var(--surface);
  border: 4px solid var(--surface-elevated);
  padding: 20px;
}
.signed-in {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}
.who {
  font-family: var(--font-pixel);
  font-size: 14px;
  overflow-wrap: anywhere;
}
.sub {
  color: var(--muted);
  font-size: 0.8rem;
  margin: 8px 0;
}
.sub a {
  color: var(--secondary);
}
.stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
.small-title {
  font-family: var(--font-pixel);
  font-size: 11px;
  margin: 20px 0 4px;
}
.row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.confirm p {
  font-size: 0.85rem;
  margin: 0 0 10px;
}
.auth {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.auth label {
  font-size: 0.85rem;
  margin-top: 8px;
}
.auth .pixel-btn,
.auth > button[type='submit'] {
  margin-top: 12px;
}
.tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px;
}
.tabs button {
  min-height: 44px;
  font-family: var(--font-pixel);
  font-size: 10px;
  color: var(--muted);
  background: var(--bg);
  border: 2px solid var(--surface-elevated);
  cursor: pointer;
}
.tabs button.on {
  color: var(--bg);
  background: var(--secondary);
  border-color: var(--secondary-shade);
}
.msg {
  font-size: 0.8rem;
  margin: 4px 0;
  color: var(--secondary);
}
.msg.error {
  color: var(--danger);
}
@media (max-width: 380px) {
  .stats {
    grid-template-columns: 1fr 1fr;
  }
}
</style>
