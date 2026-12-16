import { test, expect, type Page, type Locator } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { groups, labels } from '../src/admin/menu'
import { roles } from '../src/shared/domain'
const dir = process.env.SHOTS || 'test-results/county'
mkdirSync(dir, { recursive: true })
const go = (p: Page, k: string) => p.goto('./#/' + k)
const btn = (p: Page | Locator, x: string) => p.getByRole('button', { name: x, exact: true }).first()
const click = (p: Page, x: string) => p.getByText(x, { exact: true }).first().click()
const row = (p: Page, x: string) => p.locator('tbody tr').filter({ hasText: x }).first()
const dialog = (p: Page) => p.getByRole('dialog')
async function confirm(p: Page) {
  await btn(dialog(p), '确认').click()
  await expect(dialog(p)).toHaveCount(0)
}
async function act(p: Page, x: string, name: string) {
  await btn(row(p, x), name).click()
  await confirm(p)
}
async function mobile(m: Page, i: number) {
  await go(m, 'login')
  await click(m, roles[i])
  await click(m, '进入演示')
  await expect(m.locator('nav')).toBeVisible()
}
async function shot(p: Page, name: string) {
  await p.screenshot({ path: join(dir, 'county-' + name + '.png'), fullPage: true })
}
test.beforeEach(async ({ page: p }) => {
  p.setDefaultTimeout(5500)
  await p.setViewportSize({ width: 1440, height: 900 })
  await go(p, 'admin/login')
  for (const [k, v] of [
    ['账号', 'admin'],
    ['密码', '123456'],
    ['验证码', await p.locator('.captcha').innerText()],
  ])
    await p.getByPlaceholder(k).fill(v)
  await p.locator('button.login').click()
  await expect(p.locator('.kpis button')).toHaveCount(8)
})
test('全部导航逐项操作与网格详情视口', async ({ page: p }) => {
  test.setTimeout(120000)
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (['warning', 'error'].includes(m.type())) errors.push(m.text())
  })
  await shot(p, 'dashboard')
  for (const [title, keys] of groups.slice(1)) {
    await p.locator('.pc-menu').getByTitle(title, { exact: true }).click()
    for (const k of keys) {
      await btn(p.locator('.sub'), labels[k]).click()
      await expect(p.locator('.pc-head h1')).toHaveText(labels[k])
      if (
        [
          'grids',
          'issues',
          'devices',
          'analysis',
          'performance',
          'jobs',
          'allocation',
          'payments',
        ].includes(k)
      )
        await shot(p, k)
      if (k === 'grids') {
        await btn(row(p, 'WG-A01'), '详情').click()
        await p.screenshot({ path: join(dir, 'county-detail.png') })
        await p.keyboard.press('Escape')
      }
    }
  }
  for (const [width, height] of [
    [1280, 720],
    [1366, 768],
    [1440, 900],
    [1920, 1080],
  ]) {
    await p.setViewportSize({ width, height })
    for (const k of ['dashboard', 'grids', 'issues', 'devices', 'analysis', 'jobs', 'performance']) {
      await go(p, 'admin/' + k)
      await expect(p.locator('.pc-head h1')).toHaveText(k === 'dashboard' ? '运营统计' : labels[k])
      expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      if (k === 'grids') {
        await btn(row(p, 'WG-A01'), '详情').click()
        await expect(dialog(p)).toBeInViewport({ ratio: 0.99 })
        await p.keyboard.press('Escape')
      }
      if (width === 1366) await shot(p, k + '-1366')
    }
  }
  expect(errors).toEqual([])
})
test('协管授权、撤回与资产调整跨端实时生效', async ({ page: p, context }) => {
  const m = await context.newPage()
  m.setDefaultTimeout(6500)
  await mobile(m, 1)
  await click(m, '网格管理')
  await expect(m.locator('main')).toContainText('云景商园网格')
  await go(p, 'admin/grids')
  for (const state of [false, true]) {
    await btn(row(p, 'WG-A02'), '协管授权').click()
    await dialog(p).locator('input[type=checkbox]').first().setChecked(state)
    await dialog(p).locator('input[type=text]').fill('协管范围调整')
    await confirm(p)
    await expect(m.getByText('云景商园网格', { exact: true })).toHaveCount(state ? 1 : 0)
  }
  await go(m, 'grid/WG-A01')
  await click(m, '住户与收费责任')
  await go(p, 'admin/allocation')
  await btn(row(p, 'A02'), '划网').click()
  await dialog(p).locator('select').selectOption('WG-A01')
  await dialog(p).locator('textarea').fill('统一协管')
  await confirm(p)
  await expect(row(p, 'A02')).toContainText('云景住宅网格')
  await expect(m.locator('main')).toContainText('商铺A-12')
  await p.reload()
  await expect(row(p, 'A02')).toContainText('云景住宅网格')
})
test('催缴、群众缴费、乡镇收款、县级核对与三处统计', async ({ page: p, context }) => {
  const m = await context.newPage()
  m.setDefaultTimeout(6500)
  await mobile(m, 0)
  await go(p, 'admin/debt?grid=云景住宅网格')
  const amount = async () => p.locator('.totals b').first().innerText()
  const old = await amount()
  await act(p, '302室', '催缴')
  await click(m, '消息')
  await click(m, '物业费催缴提醒')
  await click(m, '查看相关业务')
  await click(m, '立即支付')
  await click(m, '模拟支付成功')
  await expect.poll(amount).not.toBe(old)
  await mobile(m, 2)
  await go(m, 'collect?grid=WG-A01')
  await click(m, '详情 ›')
  await click(m, '模拟线下收款')
  await m.getByPlaceholder('凭据编号').fill('OFFLINE-2026')
  await m.getByPlaceholder('收款备注').fill('线下账单核对')
  await go(p, 'admin/payments')
  await click(m, '确认登记')
  await click(m, '确认')
  await expect(row(p, 'OFFLINE-2026')).toContainText('待对账')
  await act(p, 'OFFLINE-2026', '对账')
  await expect(row(p, 'OFFLINE-2026')).toContainText('已核对')
  await shot(p, 'receipt')
  await go(p, 'admin/paid?grid=云景住宅网格')
  const received = await amount()
  await go(p, 'admin/grids?id=WG-A01')
  await expect(dialog(p).locator('.figs')).toContainText(received)
  await go(p, 'admin/gridStats')
  await expect(row(p, '云景住宅网格')).toContainText(received)
  await go(p, 'admin/dashboard?grid=云景住宅网格')
  await p.locator('.kpis button').filter({ hasText: '本期实收' }).click()
  await expect(p.getByLabel('网格', { exact: true })).toHaveValue('云景住宅网格')
})
test('县级受理基层上报并反馈到乡镇', async ({ page: p, context }) => {
  const m = await context.newPage()
  m.setDefaultTimeout(6500)
  await mobile(m, 1)
  await go(m, 'report?grid=WG-A02')
  await m.getByLabel('问题类别').selectOption({ label: '租赁数据异常' })
  await m.locator('textarea').fill('同步数据待查')
  await click(m, '提交问题')
  await expect(m.getByText('上报乡镇', { exact: true })).toBeVisible()
  await m.locator('textarea').first().fill('核对')
  await click(m, '上报乡镇')
  await expect(m.locator('main')).toContainText('待乡镇处理')
  const url = m.url()
  await mobile(m, 2)
  await m.goto(url)
  await expect(m.getByText('模拟上报县级', { exact: true }).first()).toBeVisible()
  await m.locator('textarea').first().fill('请县级确认')
  await go(p, 'admin/issues')
  await click(m, '模拟上报县级')
  await act(p, '同步数据待查', '县级受理')
  await expect(row(p, '同步数据待查')).not.toContainText('转维修')
  await shot(p, 'issue-review')
  await btn(row(p, '同步数据待查'), '确认销项').click()
  await dialog(p).locator('textarea').fill('核对完毕，回执完整')
  await confirm(p)
  await expect(m.locator('main')).toContainText('核对完毕，回执完整')
  await expect(m.locator('main')).toContainText('已解决')
})
for (const publicArea of [true, false])
  test(
    publicArea ? '公共巡查问题至第三方维修与管理销项' : '群众报修、第三方履约、县级审核与群众评价',
    async ({ page: p, context }) => {
      const m = await context.newPage()
      m.setDefaultTimeout(6500)
      const title = publicArea ? '通道照明需要复检' : '浴室龙头渗水'
      await mobile(m, publicArea ? 1 : 0)
      if (publicArea) {
        await go(m, 'report?grid=WG-A01')
        await click(m, '公共区域')
        await m.getByPlaceholder(/具体位置/).fill('云景楼梯口')
        await m.getByLabel('问题类别').selectOption({ label: '公共设施故障' })
        await m.locator('textarea').fill(title)
        await click(m, '提交问题')
        await expect(m.locator('main')).toContainText('转维修工单')
        await go(p, 'admin/issues')
        await act(p, title, '转维修')
        await expect(row(p, title)).toContainText('维修中')
        await expect(row(p, title)).not.toContainText(/转维修|确认销项/)
        await click(m, '跟踪维修工单 ›')
      } else {
        await click(m, '在线报修')
        await m.locator('textarea').fill(title)
        await m.getByPlaceholder('请输入演示姓名').fill('演示用户')
        await m.getByPlaceholder('请输入虚拟联系电话').fill('13800000001')
        await click(m, '提交报修')
      }
      await expect(m).toHaveURL(/#\/job\//)
      const url = m.url(),
        id = url.split('/job/')[1].split('?')[0]
      await go(p, 'admin/jobs')
      await act(p, id, '受理')
      await act(p, id, '派单')
      await mobile(m, 3)
      await click(m, title)
      await click(m, '确认接单')
      await m.locator('input[type=file]').nth(1).setInputFiles('public/tap.png')
      await expect(m.locator('.photos .remove').first()).toBeVisible()
      await m.locator('textarea').fill('已更换配件，测试正常')
      await click(m, '提交完工')
      await click(m, '确认')
      await expect(row(p, id)).toContainText('待审核')
      await btn(row(p, id), '详情').click()
      await expect(dialog(p).locator('img').first()).toBeVisible()
      await p.keyboard.press('Escape')
      await act(p, id, '审核通过')
      if (publicArea) {
        await act(p, id, '管理确认')
        await go(p, 'admin/issues')
        await expect(row(p, title)).toContainText('已解决')
      } else {
        await expect(row(p, id)).not.toContainText('管理确认')
        await mobile(m, 0)
        await m.goto(url)
        await m.locator('textarea').fill('处理迅速')
        await click(m, '确认并评价')
        await click(m, '确认')
        await expect(row(p, id)).toContainText('已完成')
        await go(p, 'admin/ratings')
        await expect(row(p, id)).toContainText('处理迅速')
      }
    },
  )
test('PC 模拟门禁故障、预约审批、恢复重授权与一次核验', async ({ page: p, context }) => {
  const m = await context.newPage()
  m.setDefaultTimeout(6500)
  await mobile(m, 0)
  await go(m, 'settings')
  await m.locator('input').check()
  const device = '云景小区访客终端'
  async function status(t: string) {
    await go(p, 'admin/devices')
    await btn(row(p, device), '模拟状态').click()
    await dialog(p).locator('select').selectOption(t)
    await confirm(p)
  }
  await status('离线')
  await act(p, device, '登记故障')
  await go(p, 'admin/issues')
  await expect(row(p, device)).toContainText('门禁设备故障')
  await go(m, 'invite')
  await m.getByPlaceholder('请输入访客姓名').fill('测试丙')
  await m.getByPlaceholder('请输入联系电话').fill('13800009997')
  await m.locator('textarea').fill('探访')
  await click(m, '提交预约')
  await expect(m.locator('.band')).toContainText('待审核')
  await go(p, 'admin/visits')
  await act(p, '测试丙', '通过预约')
  await expect(m.locator('.kv').filter({ hasText: '门禁授权' })).toContainText('授权失败')
  await status('在线')
  await go(p, 'admin/visits')
  await act(p, '测试丙', '重试授权')
  await expect(m.locator('main')).toContainText('授权成功')
  await act(p, '测试丙', '模拟核验')
  await expect(m.locator('.band')).toContainText('已使用')
  await act(p, '测试丙', '模拟核验')
  await expect(p.getByRole('status')).toContainText('已使用')
  await go(p, 'admin/logs')
  await expect(p.locator('tbody')).toContainText('核验通过')
  await go(p, 'admin/grants')
  await expect(p.locator('tbody')).toContainText('授权失败')
  await expect(p.locator('tbody')).toContainText('授权成功')
})

test('责任交接即时收回权限，原乡镇账号失效，接任人查看原范围', async ({ page: p, context }) => {
  const m = await context.newPage()
  m.setDefaultTimeout(7500)
  await mobile(m, 2)
  await expect(m.locator('main')).toContainText('小何')
  await go(p, 'admin/leaders')
  await btn(row(p, '云梯镇'), '责任交接').click()
  await dialog(p).locator('select').selectOption('LTB')
  await dialog(p).locator('textarea').fill('交接在办事项')
  await confirm(p)
  await expect(m).toHaveURL(/#\/login$/)
  await m.getByLabel('演示人员').selectOption('LTB')
  await click(m, '进入演示')
  await expect(m.locator('main')).toContainText('小程')
  await expect(m.locator('main')).toContainText('6 个网格')
  await go(p, 'admin/changes')
  await expect(row(p, '责任交接')).toContainText('小何')
  await expect(row(p, '责任交接')).toContainText('小程')
})
test('收款、差异复核和退款后按同一网格与账期穿透核对', async ({ page: p }) => {
  const scope = '?grid=云景住宅网格'
  await go(p, 'admin/dashboard' + scope)
  const period = await p.getByLabel('账期').inputValue()
  const card = p.locator('.kpis button').filter({ hasText: '本期实收' })
  const amount = async () => card.locator('strong').innerText()
  const before = await amount()
  await go(p, 'admin/grids?id=WG-A01')
  const aggregate = await dialog(p).locator('.figs strong').nth(2).innerText()
  await go(p, 'admin/bills' + scope + '&month=' + period)
  await btn(row(p, '302室'), '登记收款').click()
  await dialog(p).getByLabel('收款凭据').fill('县级模拟票据')
  await confirm(p)
  const total = await p.locator('.totals b').nth(1).innerText()
  const add = (value: string) =>
    '¥' +
    (Number(value.slice(1).replaceAll(',', '')) + 168).toLocaleString('zh-CN', {
      minimumFractionDigits: 2,
    })
  expect(total).toBe(add(before))
  await go(p, 'admin/dashboard' + scope)
  expect(await amount()).toBe(total)
  await p.locator('.split button').filter({ hasText: '线下收款' }).click()
  await expect(p.locator('.totals b').first()).toHaveText('¥168.00')
  await go(p, 'admin/gridStats?month=' + period)
  await expect(row(p, '云景住宅网格')).toContainText(total)
  await go(p, 'admin/grids?id=WG-A01')
  await expect(dialog(p).locator('.figs strong').nth(2)).toHaveText(add(aggregate))
  await go(p, 'admin/payments')
  await btn(row(p, '县级模拟票据'), '对账').click()
  await dialog(p).getByLabel('渠道金额').fill('100')
  await confirm(p)
  await expect(row(p, '县级模拟票据')).toContainText('金额差异')
  await act(p, '县级模拟票据', '对账')
  await expect(row(p, '县级模拟票据')).toContainText('已核对')
  await btn(row(p, '县级模拟票据'), '退款').click()
  await dialog(p).locator('textarea').fill('冲销')
  await confirm(p)
  await expect(row(p, '县级模拟票据')).toContainText('已退款')
  await go(p, 'admin/dashboard' + scope)
  expect(await amount()).toBe(before)
  await go(p, 'admin/grids?id=WG-A01')
  await expect(dialog(p).locator('.figs strong').nth(2)).toHaveText(aggregate)
})
