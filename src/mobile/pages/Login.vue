<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { roles, type Role } from '../../shared/domain'
import { useApp } from '../../stores/app'
import { router, home } from '../../router'
import Icon from '../components/Icon.vue'
const s = useApp(),
  chosen = ref<Role>(s.logged ? s.role : roles[0])
const options = computed(() =>
  [roles[1], roles[2], roles[3]].some((r) => chosen.value === r)
    ? s.adminData.users.filter(
        (u) =>
          u.role === chosen.value &&
          !u.disabled &&
          u.zone &&
          (u.role !== roles[3] || s.adminData.vendors.some((v) => v.id === u.id && v.approved)),
      )
    : [],
)
const staff = ref('')
watch(options, (x) => (staff.value = x[0]?.id || ''), { immediate: true })
function enter() {
  if ([roles[1], roles[2], roles[3]].some((r) => chosen.value === r) && !staff.value)
    return s.say('暂无授权人员')
  s.login(chosen.value, staff.value)
  router.replace(home())
}
</script>
<template>
  <div class="landscape hero"><strong>元阳物业服务</strong>智慧物业 · 便民高效</div>
  <div class="welcome center">
    <h2>欢迎使用元阳物业服务平台</h2>
    <p>请选择您的使用身份，开启便捷物业服务。</p>
  </div>
  <section class="choices">
    <button
      v-for="(role, i) in roles"
      :key="role"
      :aria-pressed="chosen === role"
      @click="chosen = role"
    >
      <i class="tile" :class="chosen === role ? 'green' : 'blue'"
        ><Icon :size="33" :name="['UserRound', 'UserRoundCog', 'Network', 'Wrench'][i]" /></i
      ><i class="pick"><Icon v-if="chosen === role" name="Check" :size="16" /></i><b>{{ role }}</b
      ><small>{{
        [
          '房屋、缴费、访客、报修',
          '房屋管理、缴费催办、业务处理',
          '辖区管理、业务统计、综合协调',
          '工单接收、维修处理、进度更新',
        ][i]
      }}</small>
    </button>
  </section>
  <div class="pad center">
    <select v-if="options.length > 1" v-model="staff" aria-label="演示人员" style="margin-bottom: 10px">
      <option v-for="u in options" :value="u.id">{{ u.zone }} · {{ u.name }}</option>
    </select>
    <button class="primary full" @click="enter"><Icon name="CirclePlay" />进入演示</button>
    <p><Icon name="Info" class="blue" :size="16" /> 当前为演示环境，所有账号及业务数据均为模拟数据。</p>
    <small>进入平台后可在个人中心切换演示身份。</small>
  </div>
</template>
<style scoped>
.hero {
  aspect-ratio: 3.35;
  justify-content: flex-start;
  padding: 6% 7%;
  font-weight: 600;
  letter-spacing: 1px;
  color: #065598;
  background: linear-gradient(#cceafe, #ebf8ff 68%, #ceeaf7);
  clip-path: ellipse(99% 99% at 50% 0);
}
.hero strong {
  font-size: clamp(22px, 6vw, 28px);
  margin-bottom: 1%;
}
.welcome {
  margin: clamp(20px, 4vh, 42px) auto 16px;
  color: #053763;
}
.welcome h2 {
  font-size: clamp(18px, 5.3vw, 23px);
}
.welcome p {
  font-size: 14px;
}
.hero:before {
  mask-image: linear-gradient(90deg, transparent, #000 22%);
}
.welcome:after {
  content: '';
  display: block;
  margin: 12px auto;
  width: 38px;
  height: 4px;
  border-radius: 8px;
  background: #46c7ae;
}
.choices {
  margin: 0 12px 23px;
  background: #ffffffb5;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 11px;
}
.choices button {
  display: block;
  text-align: left;
  border: 1px solid #dfe7f1;
  padding: 12px;
  position: relative;
  background: linear-gradient(140deg, #fbfdff, #f2f7fb);
  min-height: clamp(125px, 17vh, 155px);
  border-radius: 12px;
  box-shadow: 0 3px 6px #23455706;
}
.choices b {
  font-size: 16px;
  display: block;
  margin: 6px 0 2px;
}
.choices small {
  min-height: 36px;
}
.choices .tile {
  width: 48px;
  height: 43px;
}
.choices [aria-pressed='true'] {
  border-color: #06ae82;
  box-shadow: inset 0 0 0 1px #06ae82;
  background: #e8faf5;
}
.pick {
  position: absolute;
  right: 12px;
  top: 13px;
  width: 21px;
  height: 21px;
  border: 1.5px solid #a8b2be;
  border-radius: 50%;
  display: grid;
  place-items: center;
}
.pick:has(svg) {
  background: #00aa79;
  border-color: #00aa79;
  color: white;
}
.primary {
  font-size: 18px;
  gap: 10px;
  height: 47px;
  margin-bottom: 8px;
  background: linear-gradient(115deg, #18c192, #00b580, #15c58a);
}
.pad p {
  font-size: 12px;
  margin-bottom: 14px;
}
@media (max-width: 350px) {
  .choices button {
    padding: 9px;
  }
  .choices small {
    font-size: 11px;
  }
  .choices {
    gap: 8px;
    padding: 10px;
  }
  .welcome p {
    font-size: 12px;
  }
}
</style>
