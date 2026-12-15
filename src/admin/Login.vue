<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { UserRound, LockKeyhole, ShieldCheck, Building2, Eye, EyeOff } from 'lucide-vue-next'
import { brand, prefix, loginPassword } from './menu'
const router = useRouter(),
  remember = ref(localStorage.getItem(prefix + 'remember') === 'yes'),
  user = ref(remember.value ? 'admin' : ''),
  pwd = ref(remember.value ? loginPassword() : ''),
  captcha = ref(''),
  code = ref(''),
  error = ref(''),
  visible = ref(false)
function refresh() {
  const last = code.value
  do {
    code.value = String(Math.floor(Math.random() * 9000) + 1000)
  } while (last === code.value)
  captcha.value = ''
}
refresh()
function login() {
  if (!user.value.trim() || !pwd.value || !captcha.value) {
    error.value = '请填写账号、密码及验证码'
    return
  }
  if (captcha.value !== code.value) {
    error.value = '验证码不正确，请重新输入'
    refresh()
    return
  }
  if (user.value.trim() !== 'admin' || pwd.value !== loginPassword()) {
    error.value = '账号或密码不正确'
    refresh()
    return
  }
  try {
    localStorage.setItem(prefix + 'remember', remember.value ? 'yes' : 'no')
    localStorage.setItem(prefix + 'session', 'admin')
    router.replace('/admin/dashboard')
  } catch {
    error.value = '请允许本站使用本地存储'
  }
}
</script>
<template>
  <div class="entrance">
    <form @submit.prevent="login">
      <div class="logo"><Building2 :size="30" /></div>
      <h1>{{ brand }}</h1>
      <label
        ><UserRound /><input v-model="user" aria-label="账号" placeholder="账号" autocomplete="username"
      /></label>
      <label
        ><LockKeyhole /><input
          v-model="pwd"
          aria-label="密码"
          :type="visible ? 'text' : 'password'"
          placeholder="密码"
          autocomplete="current-password" /><button
          type="button"
          aria-label="显示或隐藏密码"
          @click="visible = !visible"
        >
          <component :is="visible ? EyeOff : Eye" /></button
      ></label>
      <div class="code">
        <label
          ><ShieldCheck /><input
            v-model.trim="captcha"
            maxlength="4"
            inputmode="numeric"
            placeholder="验证码"
            aria-label="验证码"
        /></label>
        <button class="captcha" type="button" title="点击刷新验证码" @click="refresh">{{ code }}</button>
      </div>
      <div class="memory">
        <label><input v-model="remember" type="checkbox" />记住密码</label
        ><span role="alert">{{ error }}</span>
      </div>
      <button class="login">登 录</button>
      <small>演示账号 admin　初始密码 123456</small>
    </form>
    <footer>© {{ new Date().getFullYear() }} {{ brand }}　·　演示环境</footer>
  </div>
</template>
<style scoped>
.entrance {
  min-height: 100dvh;
  display: grid;
  place-items: center;
  position: relative;
  background:
    linear-gradient(125deg, #0c284c85, #002a3c40 60%, #04243296),
    url('/estate.png') center/cover;
  font:
    14px 'Microsoft YaHei',
    sans-serif;
  color: #344357;
}
form {
  box-sizing: border-box;
  width: min(414px, 92vw);
  border-radius: 12px;
  padding: 32px 36px 26px;
  background: #fff;
  box-shadow: 0 20px 65px #01283e38;
  margin: 52px auto 70px;
}
.logo {
  display: grid;
  place-items: center;
  border-radius: 14px;
  background: linear-gradient(135deg, #1c9cc8, #08b499);
  color: white;
  width: 50px;
  height: 50px;
  margin: auto;
}
h1 {
  text-align: center;
  font-size: clamp(18px, 4vw, 23px);
  margin: 14px 0 27px;
  font-weight: 600;
}
label,
.code,
.memory {
  display: flex;
  align-items: center;
  gap: 10px;
}
form > label,
.code label {
  border: 1px solid #d9e2ec;
  border-radius: 6px;
  padding: 0 12px;
  height: 43px;
  flex: 1;
  min-width: 0;
  color: #98a9ba;
}
form > label {
  margin-bottom: 18px;
}
label:focus-within {
  border-color: #079d9b;
}
svg:not(.logo svg) {
  width: 17px;
}
input,
button {
  border: none;
  background: none;
  color: #253854;
  outline-offset: 2px;
  font: inherit;
  min-width: 0;
}
input {
  flex: 1;
  outline: none;
  accent-color: #009e93;
}
button {
  cursor: pointer;
  color: inherit;
  padding: 0;
}
.captcha {
  background: repeating-linear-gradient(24deg, #08aba622 1px, transparent 2px, transparent 9px), #eaf5fa;
  color: #146697;
  letter-spacing: 6px;
  font: italic bold 23px/45px Georgia;
  width: 102px;
  border-radius: 6px;
}
.memory {
  justify-content: space-between;
  margin: 20px 0;
}
.memory label {
  gap: 5px;
}
.memory input {
  margin: 0;
}
.memory span {
  color: #cb4052;
  font-size: 13px;
}
.login {
  width: 100%;
  line-height: 44px;
  font-size: 16px;
  font-weight: bold;
  color: white;
  background: linear-gradient(110deg, #087eb9, #06aa99);
  border-radius: 6px;
}
small,
footer {
  text-align: center;
  font-size: 13px;
}
small {
  display: block;
  color: #74869a;
  margin-top: 18px;
}
footer {
  position: absolute;
  bottom: 22px;
  color: white;
  text-shadow: 0 1px 4px #102038;
}
</style>
