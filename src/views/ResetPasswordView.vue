<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { supabase } from '../lib/supabaseClient'

const password = ref('')
const confirmPassword = ref('')
const error = ref('')
const loading = ref(false)
const router = useRouter()

async function handleSubmit() {
  error.value = ''
  if (password.value.length < 6) {
    error.value = 'Password must be at least 6 characters.'
    return
  }
  if (password.value !== confirmPassword.value) {
    error.value = 'Passwords do not match.'
    return
  }

  loading.value = true
  try {
    const { error: updateError } = await supabase.auth.updateUser({ password: password.value })
    if (updateError) throw updateError
    await supabase.auth.signOut()
    router.push({ name: 'login', query: { reset: '1' } })
  } catch (err) {
    error.value = err.message
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="reset-page">
    <div class="reset-page__card">
      <p class="reset-page__eyebrow">Schedule Planner</p>
      <h1>Set a new password</h1>
      <p class="reset-page__intro">Choose a new password for your account.</p>
      <form @submit.prevent="handleSubmit">
        <label>
          <span>New password</span>
          <input v-model="password" type="password" required autocomplete="new-password" placeholder="Minimum 6 characters" />
        </label>
        <label>
          <span>Confirm password</span>
          <input v-model="confirmPassword" type="password" required autocomplete="new-password" placeholder="••••••••" />
        </label>
        <p v-if="error" class="reset-page__error">{{ error }}</p>
        <button class="reset-page__primary" type="submit" :disabled="loading">
          {{ loading ? 'Updating...' : 'Update password' }}
        </button>
      </form>
    </div>
  </div>
</template>

<style scoped>
.reset-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: #f7f4ee;
  color: #25231f;
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  box-sizing: border-box;
}
.reset-page, .reset-page *, .reset-page *::before, .reset-page *::after { box-sizing: border-box; }

.reset-page__card {
  width: min(100%, 440px);
  background: #ffffff;
  border: 1px solid #e7e1d7;
  border-radius: 20px;
  padding: 40px;
}

.reset-page__eyebrow {
  margin: 0 0 12px;
  color: #3f704f;
  font-size: 14px;
  font-weight: 900;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

h1 {
  margin: 0 0 10px;
  color: #22211f;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 30px;
  font-weight: 700;
  line-height: 1.15;
}

.reset-page__intro {
  margin: 0 0 28px;
  color: #8a8377;
  font-size: 16px;
  font-weight: 700;
  line-height: 1.4;
}

form {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

label {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

label > span {
  color: #5d594f;
  font-size: 14px;
  font-weight: 900;
}

input {
  width: 100%;
  height: 52px;
  border: 2px solid #e7e1d7;
  border-radius: 12px;
  padding: 0 18px;
  background: #ffffff;
  color: #22211f;
  font: 17px/1 Inter, ui-sans-serif, system-ui, sans-serif;
  font-weight: 700;
  outline: none;
  transition: border-color 180ms ease, box-shadow 180ms ease;
}

input:focus {
  border-color: #2f563d;
  box-shadow: 0 0 0 5px rgba(63, 112, 79, 0.13);
}

.reset-page__error {
  color: #c0392b;
  margin: 0;
  font-size: 15px;
  line-height: 1.3;
}

.reset-page__primary {
  width: 100%;
  height: 54px;
  border: 0;
  border-radius: 12px;
  background: #cc6938;
  color: #ffffff;
  font: 17px/1 Inter, ui-sans-serif, system-ui, sans-serif;
  font-weight: 900;
  cursor: pointer;
  box-shadow: 0 14px 30px rgba(204, 105, 56, 0.24);
  transition: transform 180ms ease, box-shadow 180ms ease, opacity 180ms ease;
}

.reset-page__primary:hover:not(:disabled) {
  transform: translateY(-1px);
}

.reset-page__primary:disabled {
  cursor: wait;
  opacity: 0.75;
}
</style>
