import { test, expect } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
test('页面布局与视口', async ({ page }) => {
  test.setTimeout(180000)
  const errors: string[] = [],
    dir = process.env.SHOTS || 'test-results/ui'
  mkdirSync(dir, { recursive: true })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (res) => {
    if (res.status() >= 400) errors.push(res.url())
  })
  await page.goto('./')
  for (const [i, paths] of [
    [
      'login',
      'home',
      'services',
      'bills',
      'bill/FIRST',
      'invite',
      'pass/FK0',
      'repair',
      'job/BX10001',
      'messages',
      'me',
      'assets',
      'bindings',
      'visits',
      'payments',
      'settings',
    ],
    ['desk', 'fees', 'collect', 'jobs', 'verify', 'people', 'issues', 'stats'],
    ['town', 'stats', 'assets'],
    ['provider', 'vendor', 'job/BX10002'],
  ].entries()) {
    await page.goto('./#/login')
    await page.locator('.choices button').nth(i).click()
    await page.getByText('进入演示', { exact: true }).click()
    await expect(page.locator('nav')).toBeVisible()
    const bill = await page.evaluate(
      () => JSON.parse(localStorage.getItem('yy-demo-data-v1')!).bills[0].id,
    )
    for (const path of paths) {
      await page.goto('./#/' + path.replace('FIRST', bill))
      await page.waitForTimeout(140)
      await expect(page.locator('main section,main .menu,main .msg,main .empty').first()).toBeVisible({
        timeout: 3000,
      })
      for (const width of [320, 360, 375, 390, 414, 430, 1280]) {
        await page.setViewportSize({ width, height: 844 })
        const info = await page.evaluate(() => ({
          width: document.body.scrollWidth,
          main: document.querySelector('main')!.clientWidth,
          over: [
            ...document.querySelectorAll('section,button,main,header,nav,.dock,.row,.field,.between'),
          ]
            .filter((e) => e.scrollWidth > e.clientWidth + 3 && e.clientWidth)
            .map((e) => [e.className, e.textContent?.slice(0, 12)]),
        }))
        if (info.width > width || info.main > 460 || info.over.length)
          errors.push([path, width, JSON.stringify(info)].join(' '))
        if ([320, 390, 430, 1280].includes(width))
          await page.screenshot({ path: join(dir, i + '-' + path.split('/')[0] + '-' + width + '.png') })
      }
    }
  }
  expect(errors).toEqual([])
})
