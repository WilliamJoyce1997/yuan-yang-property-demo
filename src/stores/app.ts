import { defineStore } from 'pinia'
import { ref, computed, shallowRef } from 'vue'
import { roles, type Role, type DB, byId } from '../shared/domain'
import { seed, version } from '../mock/seed'
import { execute, type Command } from '../mock/actions'
import { completeSnapshot } from '../mock/grid'
import { scope } from '../mock/scope'
import { clear, createStore } from 'idb-keyval'
let photoStore: ReturnType<typeof createStore> | undefined
export const pictures = () => (photoStore ??= createStore('yy-property-images', 'photos'))
const key = 'yy-demo-data-v' + version
export const useApp = defineStore('demo', () => {
  const role = ref<Role>(roles[0]),
    logged = ref(false),
    toast = ref(''),
    now = ref(Date.now())
  let timer: number
  function say(t: string) {
    toast.value = t
    clearTimeout(timer)
    timer = window.setTimeout(() => (toast.value = ''), 2700)
  }
  const db = shallowRef<DB>(seed())
  try {
    const saved = localStorage.getItem(key)
    if (saved) {
      const d = JSON.parse(saved)
      if (d.version === version && d.assets?.length && d.bills) {
        db.value = completeSnapshot(d)
        if (JSON.stringify(d) !== saved) localStorage.setItem(key, JSON.stringify(d))
      }
    } else localStorage.setItem(key, JSON.stringify(db.value))
    const r = sessionStorage.getItem('yy-role') as Role
    if (roles.includes(r)) {
      role.value = r
      logged.value = true
    }
  } catch {
    say('浏览器存储不可用，请检查站点设置')
  }
  const staff = ref(sessionStorage.getItem('yy-staff') || '')
  const v = computed(() => scope(db.value, role.value, staff.value))
  const validAccount = computed(() => {
    const me = v.value.me
    if (role.value === roles[0]) return true
    if (staff.value && me.id !== staff.value) return false
    return (
      !('disabled' in me && me.disabled) &&
      !!me.zone &&
      (!v.value.provider || v.value.vendors.some((p) => p.id === me.id && p.approved))
    )
  })
  function login(r: Role, id = '') {
    if (!roles.includes(r)) return
    staff.value = id
    role.value = r
    logged.value = true
    try {
      sessionStorage.setItem('yy-role', r)
      sessionStorage.setItem('yy-staff', id)
    } catch {
      say('身份仅在当前页面有效')
    }
  }
  function save(d: DB) {
    completeSnapshot(d)
    localStorage.setItem(key, JSON.stringify(d))
    db.value = d
    now.value = Date.now()
  }
  function run(c: Command, quiet = false) {
    try {
      if (!logged.value || !validAccount.value) return
      const saved = localStorage.getItem(key)
      if (saved && saved !== JSON.stringify(db.value)) {
        db.value = completeSnapshot(JSON.parse(saved))
        say('数据已变化，请重新核对')
        return
      }
      const { d, id, result } = execute(db.value, role.value, c, Date.now(), staff.value)
      save(d)
      if (!quiet) say(result)
      return { id, result }
    } catch (e) {
      say(e instanceof DOMException ? '存储失败，请检查浏览器空间' : (e as Error).message)
    }
  }
  const externalRevision = ref(0)
  window.addEventListener('storage', (e) => {
    if (e.key !== key || !e.newValue) return
    try {
      const fresh: DB = JSON.parse(localStorage.getItem(key) || e.newValue)
      if (fresh.version !== version || !fresh.assets?.length || !fresh.bills) return
      db.value = completeSnapshot(fresh)
      now.value = Date.now()
      prompt.value = undefined
      externalRevision.value++
    } catch {
      say('演示数据异常，请核查站点存储')
    }
  })
  async function reset() {
    try {
      save(seed())
      await clear(pictures())
      say('已恢复初始演示数据')
    } catch {
      say('请检查本地存储权限')
    }
  }
  const prompt = ref<{ text: string; ok: () => void }>()
  function ask(text: string, ok: () => void) {
    prompt.value = { text, ok }
  }
  function addr(id: string) {
    const a = v.value.addresses.find((x) => x.id === id)
    return a ? a.estate + ' ' + a.building + a.room : '暂无绑定房屋'
  }
  function person(id: string) {
    return byId(v.value.people, id)?.name
  }
  function adminCommit(change: (source: DB) => { d: DB; result: string }) {
    if (localStorage.getItem('yy-property-admin-session') !== 'admin') throw Error('请重新登录')
    const saved = localStorage.getItem(key)
    if (saved && saved !== JSON.stringify(db.value)) {
      db.value = completeSnapshot(JSON.parse(saved))
      throw Error('数据已变化，请重新核对')
    }
    const { d, result } = change(db.value)
    if (d.issues.some((x) => x.job && x.state === '已解决' && byId(d.jobs, x.job)?.stage !== '已完成'))
      throw Error('请先完成关联维修工单的验收')
    save(d)
    return result
  }
  return {
    validAccount,
    externalRevision,
    adminCommit,
    adminData: computed(() => db.value),
    role,
    logged,
    login,
    run,
    v,
    reset,
    say,
    toast,
    ask,
    prompt,
    addr,
    person,
    now,
  }
})
