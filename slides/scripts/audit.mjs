import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdir, readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const deck = fileURLToPath(new URL('../', import.meta.url))
const sections = ['01-intro', '02-operations', '03-lazy', '04-algebra', '05-sparse', '06-persistent', '07-permanent', '08-two-dimensional', '09-lichao']
const source = await readFile(resolve(deck, 'slides.md'), 'utf8').catch(() => '')
assert.equal([...source.matchAll(/^src: .\/pages\//gm)].length, 9, '九份教学模块必须从 slides.md 引入')
let notes = 0
for (const section of sections) {
  const content = await readFile(resolve(deck, 'pages', section + '.md'), 'utf8')
  notes += [...content.matchAll(/^<!--\s*\r?\n[\s\S]*?^-->/gm)].length
}
assert.equal(notes, 37, '每页一份讲者备注')

const { chromium } = await import('playwright-core')
const output = resolve(process.argv[2] ?? '.verify-shots')
const dist = resolve(deck, 'dist')
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json' }
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    const file = resolve(dist, '.' + (extname(pathname) ? pathname : '/index.html'))
    if (!file.startsWith(dist + sep)) {
      res.writeHead(403).end()
      return
    }
    const data = await readFile(file)
    res.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream' }).end(data)
  } catch {
    res.writeHead(404).end()
  }
})
await new Promise((ready, reject) => server.once('error', reject).listen(3035, '127.0.0.1', ready))
let browser
const errors = { console: [], page: [], math: [], overflow: [], interaction: [], polish: [] }
const coverage = []
const measurements = {}
const chapters = new Set([1, 5, 8, 12, 17, 18, 21, 24, 29, 32, 34])
const expectedTitles = { 1:'线段树专题', 2:'全景路线图', 7:'递归建树', 15:'工程化封装', 17:'课间休息', 26:'3D', 37:'全课复盘' }
try {
  await mkdir(output, { recursive: true })
  browser = await chromium.launch({ headless: true, executablePath: process.env.SLIDES_CHROMIUM || undefined })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
  // Headless Chromium has no screen to keep awake. Use Slidev's built-in setting.
  await page.addInitScript(() => localStorage.setItem('slidev-wake-lock', 'false'))
  let number = 0
  page.on('console', msg => { if (msg.type() === 'error') errors.console.push([number, msg.text()]) })
  page.on('pageerror', error => errors.page.push([number, error.message]))
  const root = page.locator('.slidev-page-active .slidev-layout')
  async function open(n) {
    number = n
    await page.goto('http://127.0.0.1:3035/' + n, { waitUntil: 'networkidle' })
    await root.last().waitFor()
    await page.evaluate(() => document.fonts.ready)
  }
  const slide = () => root.last()
  const capture = () => page.screenshot({ path: resolve(output, 'slide-' + String(number).padStart(2, '0') + '.png') })
  async function inspect(state) {
    const result = await slide().evaluate((layout, chrome) => {
      const box = layout.getBoundingClientRect()
      const footer = document.querySelector('.deck-footer')
      const floor = (chrome && footer?.getBoundingClientRect().top) || box.bottom
      const overflow = new Set()
      function check(rect, label) {
        if (rect.width < 1 || rect.height < 1) return
        if (rect.left < box.left - 2 || rect.right > box.right + 2 || rect.top < box.top - 2 || rect.bottom > floor + 2)
          overflow.add(label + ' (' + [rect.left - box.left, rect.right - box.left, rect.bottom - box.top, floor - box.top].map(Math.round).join(', ') + ')')
      }
      const candidates = layout.querySelectorAll('h1,h2,h3,p,li,table,.panel,.viz,pre,svg,svg text,img,canvas,input,button,.shiki-magic-move-container')
      for (const el of candidates) {
        if (el.closest('.katex, .slidev-vclick-hidden')) continue
        const style = getComputedStyle(el)
        if (style.visibility === 'hidden' || style.display === 'none') continue
        check(el.getBoundingClientRect(), el.tagName + ' ' + (el.textContent ?? '').trim().slice(0, 36))
      }
      const walker = document.createTreeWalker(layout, NodeFilter.SHOW_TEXT)
      while (walker.nextNode()) {
        const node = walker.currentNode
        const el = node.parentElement
        if (!node.textContent.trim() || el.closest('.katex, .slidev-vclick-hidden, svg, script, style')) continue
        const style = getComputedStyle(el)
        if (style.visibility === 'hidden' || style.display === 'none') continue
        const range = document.createRange()
        range.selectNodeContents(node)
        for (const rect of range.getClientRects()) check(rect, node.textContent.trim().slice(0, 42))
      }
      for (const el of layout.querySelectorAll('pre, .slidev-code-wrapper')) {
        if (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2)
          overflow.add('code scroll ' + el.textContent.trim().slice(0, 44))
      }
      const visibleText = layout.innerText
      const inlineMath = (visibleText.match(/(?<![\\$])\$(?!\$)(?:\\.|[^$\\\r\n])+\$(?!\$)/g) ?? [])
        .filter(candidate => candidate.slice(1, -1).trim())
      return {
        overflow: [...overflow],
        katex: layout.querySelectorAll('.katex-error').length,
        displayMath: (visibleText.match(/\$\$/g) ?? []).length,
        inlineMath,
      }
    }, !chapters.has(number))
    if (result.overflow.length) errors.overflow.push([number, state, result.overflow])
    if (result.katex || result.displayMath || result.inlineMath.length)
      errors.math.push({ slide: number, state, katex: result.katex, displayMath: result.displayMath, inlineMath: result.inlineMath })
  }
  const button = name => slide().getByRole('button', { name, exact: true })
  async function click(name) {
    await button(name).click({ timeout: 2500 })
    assert.equal(new URL(page.url()).pathname, '/' + number, '交互触发了翻页')
  }
  async function contains(selector, text) {
    assert.match(await slide().locator(selector).innerText({ timeout: 2500 }), text)
  }
  const polishChecks = {
    16: async () => {
      const gap = await slide().locator('.deck-right pre').evaluate(code => {
        const footer = document.querySelector('.deck-footer')
        const layout = code.closest('.slidev-layout')
        const scale = layout.getBoundingClientRect().width / layout.offsetWidth
        return (footer.getBoundingClientRect().top - code.getBoundingClientRect().bottom) / scale
      })
      assert.ok(gap >= 16, '第 16 页右栏代码与页脚的距离为 ' + gap.toFixed(1) + 'px')
      const style = await slide().locator('.deck-right pre code').evaluate(code => {
        const { fontVariantLigatures, fontFeatureSettings } = getComputedStyle(code)
        return { fontVariantLigatures, fontFeatureSettings }
      })
      assert.equal(style.fontVariantLigatures, 'none')
      assert.match(style.fontFeatureSettings, /"liga" 0/)
      assert.match(style.fontFeatureSettings, /"calt" 0/)
      return { templateFooterGap: Number(gap.toFixed(1)) }
    },
    25: async () => {
      assert.equal(await slide().locator('.deck-right .panel .katex').count(), 1)
    },
    35: async () => {
      assert.equal(await slide().locator('.lichao-rules .katex').count(), 3)
    },
  }
  const scenarios = {
    4: async () => { await click('10³'); await contains('[data-scale]', /1,000/); await click('10⁵'); await click('5×10⁵'); await contains('[data-scale]', /500,000/) },
    7: async () => {
      await click('下一步'); await contains('[data-step]', /01/); await click('上一步'); await click('自动播放')
      await page.waitForTimeout(720); await click('暂停'); await contains('[data-step]', /01/)
      await click('原版动画演示'); assert.equal(await slide().locator('img').evaluate(async img => { await img.decode(); return img.naturalWidth > 0 }), true)
      await inspect('原版动画'); await click('交互步进建树'); await click('重置')
      for (let i = 0; i < 18; i++) await click('下一步')
      await contains('[data-viz-status]', /15/); await inspect('建树完成'); await click('重置')
    },
    10: async () => {
      await contains('[data-viz-status]', /2 \+ 3 \+ 4 = 9/)
      await click('[1, 4]'); await contains('[data-viz-status]', /6 \+ 4 = 10/)
      await click('[2, 5]'); await contains('[data-viz-status]', /2 \+ 3 \+ 9 = 14/)
      await click('[3, 5]'); await contains('[data-viz-status]', /3 \+ 9 = 12/)
      await click('ql −'); await contains('[data-viz-status]', /14/)
      await click('qr −'); await contains('[data-viz-status]', /9/); await inspect('自定义查询')
    },
    14: async () => {
      await click('下一步'); await contains('[data-viz-status]', /6 → 12/)
      for (let i = 0; i < 5; i++) { await inspect('懒标记 ' + i); await click('下一步') }
      await contains('[data-viz-status]', /4 \+ 5 = 9/); await capture()
      await click('上一步'); await click('重置')
    },
    15: async () => {
      for (let i = 0; i < 2; i++) {
        await page.keyboard.press('ArrowRight')
        await page.waitForTimeout(850)
        assert.equal(new URL(page.url()).pathname, '/15')
        await inspect('Magic Move ' + (i + 1))
      }
      await contains('.shiki-magic-move-container', /apply/)
    },
    26: async () => {
      await click('下一步插入'); await contains('[data-tot]', /3/)
      await click('下一步插入'); await contains('[data-tot]', /6/)
      await click('下一步插入'); await click('下一步插入'); await contains('[data-tot]', /12/)
      await click('俯视版本层'); await click('正视树结构'); await click('3D 立体视角')
      const canvas = slide().locator('canvas')
      await page.waitForTimeout(450)
      const before = await canvas.evaluate(el => el.toDataURL())
      await capture()
      const { x, y, width, height } = await canvas.boundingBox()
      await page.mouse.move(x + width / 2, y + height / 2)
      await page.mouse.down()
      await page.mouse.move(x + width / 2 + 70, y + height / 2 + 32, { steps: 6 })
      await page.mouse.up()
      await page.waitForTimeout(400)
      assert.notEqual(await canvas.evaluate(el => el.toDataURL()), before)
      assert.equal(new URL(page.url()).pathname, '/26')
      await click('放大'); await click('缩小'); await page.mouse.wheel(0, -120)
      await slide().getByLabel('旧版本').selectOption('1')
      await slide().getByLabel('新版本').selectOption('3')
      await contains('[data-difference]', /10 − 3 = 7/)
      await inspect('版本差分')
      await slide().getByLabel('位置').selectOption('4')
      await slide().getByLabel('增量').fill('100')
      await click('自定义插入'); await contains('[data-tot]', /15/)
      await contains('[data-insertion]', /pos=4.*\+100/)
      await inspect('第五次自定义插入')
      await click('上一步回退'); await contains('[data-tot]', /12/)
      await click('上一步回退'); await contains('[data-tot]', /9/)
      await slide().getByLabel('位置').selectOption('3')
      await slide().getByLabel('增量').fill('6')
      await click('自定义插入'); await contains('[data-tot]', /12/); await contains('[data-insertion]', /pos=3.*\+6/)
      await click('重置'); await contains('[data-tot]', /0/)
    },
    30: async () => {
      await click('下一步')
      await click('查询叶子 pos = 2')
      for (let i = 2; i < 5; i++) { await click('下一步'); await inspect('基础版 ' + i) }
      await contains('[data-viz-status]', /= 5/)
      const summary = slide().locator('summary')
      await summary.click({ timeout: 2500 })
      await inspect('展开基础版代码')
      assert.equal(await slide().locator('.basic-query').getAttribute('open'), '')
      assert.equal(new URL(page.url()).pathname, '/30')
      await summary.click({ timeout: 2500 })
      await click('满血版（区间改 + 区间查）')
      for (let i = 0; i < 9; i++) { await click('下一步'); await inspect('满血版 ' + i); if (i === 6) await capture() }
      await contains('[data-viz-status]', /= 6/); await click('上一步'); await click('重置')
    },
    33: async () => {
      await click('[1,2]'); await contains('[data-inner-status]', /lenₓ = 1/)
      await click('[2,2]'); await contains('[data-inner-status]', /tag \+= 2/)
      await click('查询矩形'); await contains('[data-inner-status]', /矩形和 = 12/)
      await click('全宽下半'); await click('[1,4]'); await contains('[data-inner-status]', /lenₓ = 4/)
      await click('右上角'); await inspect('矩形预设')
      await click('外层 X · 改与查'); await inspect('外层实现')
      await click('内层 Y · 改与查'); await contains('pre:visible', /if \(!p\) return 0;/); await inspect('内层实现')
    },
    35: async () => {
      for (const [scene, result] of [['左半相交', /左儿子/], ['右半相交', /右儿子/], ['完全被压制', /无需下传/]]) {
        await click(scene); await click('下一步'); await click('下一步'); await contains('[data-viz-status]', result)
        await inspect(scene)
        if (scene === '左半相交') await capture()
      }
      const range = slide().getByRole('slider')
      await range.focus(); await page.keyboard.press('End')
      await contains('[data-li-answer]', /k = 8/)
      await click('上一步'); await click('重置')
      await click('原版原理图'); assert.equal(await slide().locator('img').evaluate(async img => { await img.decode(); return img.naturalWidth > 0 }), true)
      await inspect('原版原理图'); await click('交互几何演示')
    },
  }
  for (let n = 1; n <= 37; n++) {
    await open(n)
    assert.equal(await slide().locator('h1').count(), 1, '每页应有一个标题')
    if (expectedTitles[n]) assert.match(await slide().locator('h1').innerText(), new RegExp(expectedTitles[n]))
    const chrome = page.locator('.deck-footer')
    if (chapters.has(n)) assert.equal(await chrome.count(), 0, '章节、封面和休息页隐藏页脚')
    else assert.match(await chrome.innerText(), new RegExp(String(n).padStart(2, '0') + ' / 37'))
    await inspect('初始')
    if (polishChecks[n]) {
      try { Object.assign(measurements, await polishChecks[n]()) }
      catch (error) { errors.polish.push([n, error.message]) }
    }
    await capture()
    if (scenarios[n]) {
      try { await scenarios[n](); coverage.push(n) }
      catch (error) { errors.interaction.push([n, error.message]) }
    }
  }
  console.log(JSON.stringify({ slides: 37, speakerNotes: notes, viewport: '1280×720', chromium: browser.version(), interactionSlides: coverage, measurements, output, errors }, null, 2))
  assert.equal(Object.values(errors).flat().length, 0, '浏览器验收存在错误')
} finally {
  try { await browser?.close() }
  finally { await new Promise(done => server.close(done)) }
}
