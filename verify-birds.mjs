import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { resolve, sep } from 'node:path'
import { mkdirSync } from 'node:fs'
import { birdFacts } from './src/birdFacts.js'
import { birdSongs } from './src/birdSongs.js'

const out = process.env.SHOTS || 'checks'
const local = 'https://grove.test/'
const app = new URL(process.env.DEMO_URL || local + 'play.html')
app.searchParams.set('birds', '1')
const ids = ['apapane', 'amakihi', 'iiwi', 'aki']
const browser = await chromium.launch({
  headless: true, executablePath: process.env.CHROME || undefined,
  args: ['--enable-unsafe-swiftshader', '--enable-gpu']
})
mkdirSync(out, { recursive: true })

// Serve the actual built files under a single HTTPS origin without a listening port.
async function useBuild(page) {
  const root = resolve('docs') + sep
  await page.route(local + '**', route => {
    const file = resolve('docs', '.' + new URL(route.request().url()).pathname)
    if (!file.startsWith(root)) return route.abort()
    return route.fulfill({ path: file })
  })
}

async function test(mobile) {
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }
  const device = mobile ? 'mobile' : 'desktop'
  const page = await browser.newPage({ viewport, hasTouch: mobile })
  page.setDefaultTimeout(15000)
  if (app.origin === new URL(local).origin) await useBuild(page)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', res => {
    if (res.status() >= 400 && res.url().includes('/birds/')) errors.push(res.url())
  })
  const el = selector => page.locator(selector)
  const press = selector => mobile ? el(selector).tap() : el(selector).click()
  const dialog = el('#birdBox')
  const settle = () => page.evaluate(async () => {
    await document.fonts.ready
    await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)))
  })
  const shot = async label => {
    await settle()
    if (mobile) await page.waitForTimeout(250) // Let Chromium’s touch highlight fade.
    await page.screenshot({ path: resolve(out, 'birds-' + device + '-' + label + '.png') })
  }
  const fit = async selector => {
    const ok = await el(selector).evaluate(e => {
      const r = e.getBoundingClientRect()
      return r.width > 1 && r.left >= -1 && r.top >= -1 &&
        r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 &&
        e.scrollWidth <= e.clientWidth + 1
    })
    assert(ok, device + ' overflow: ' + selector)
  }
  const checkControls = async () => {
    await settle()
    for (const sel of ['#birdBook', '#birdAudio']) {
      if (!await el(sel).isVisible()) continue
      await fit(sel)
      const blocked = await el(sel).evaluate(e => {
        const r = e.getBoundingClientRect()
        const obstacles = ['.brand', '.commands', 'nav', '#actions', '#tools', '#summary',
          '#drawer', '#lab', '#legend', '#notice', 'footer', '#comparison', '#birdBook', '#birdAudio']
        return [...document.querySelectorAll(obstacles.join(','))].filter(other => {
          if (other.contains(e) || e.contains(other)) return false
          const a = other.getBoundingClientRect()
          return Math.min(a.right, r.right) - Math.max(a.left, r.left) > 1 &&
            Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top) > 1
        }).map(other => other.id || other.className || other.tagName)
      })
      assert.deepEqual(blocked, [], device + ' overlap at ' + sel + ' with ' + blocked)
      assert(await el(sel).evaluate(e => {
        const r = e.getBoundingClientRect()
        return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
      }), device + ' covered ' + sel)
    }
  }
  // Observe the page's real media element. Playback, decoding and promises are native.
  await page.addInitScript(() => {
    const nativePlay = HTMLMediaElement.prototype.play
    window.birdPlayers = new Set()
    HTMLMediaElement.prototype.play = function (...args) {
      if (this instanceof HTMLAudioElement) window.birdPlayers.add(this)
      return nativePlay.apply(this, args)
    }
  })
  const quiet = () => page.waitForFunction(() => [...window.birdPlayers].every(player => player.paused))
  const audible = id => page.waitForFunction(name => {
    const active = [...window.birdPlayers].filter(p => !p.paused && p.currentTime > 0 && !p.muted && p.volume > 0 && p.readyState >= 2)
    return active.length === 1 && active[0].currentSrc.endsWith('/birds/' + name + '.mp3')
  }, id)
  const visibleBird = '.birdTarget:not([hidden])'
  const journal = async () => {
    await press('#birdBook')
    await el('#studyBirds').waitFor()
    await fit('#birdBox')
    await quiet()
  }
  const close = async () => {
    await press('#closeBird')
    await dialog.waitFor({ state: 'hidden' })
    await settle()
    await quiet()
  }
  const visitor = async () => {
    const target = el(visibleBird).first()
    await target.waitFor()
    return target.getAttribute('data-bird')
  }
  const visit = async id => {
    const fact = birdFacts[id], song = birdSongs[id]
    assert.equal(await el('#birdTitle').innerText(), fact.name)
    assert((await dialog.innerText()).includes(fact.scientific))
    const image = el('#birdBox .birdPhoto')
    assert.equal(await image.getAttribute('alt'), fact.alt)
    const photo = await image.evaluate(async img => {
      await img.decode()
      return img.naturalWidth > 100 && img.naturalHeight > 100 && img.currentSrc
    })
    assert(photo && photo.endsWith('/birds/' + id + '.jpg'), 'missing photograph for ' + id)
    await fit('#birdBox')
    await shot(id)
    await press('#songPreview')
    await audible(id)
    assert.match(await el('#songPreview').innerText(), /stop/i)
    await press('#songPreview')
    await quiet()
    await press('#birdBox summary')
    await el('#birdBox details a').last().scrollIntoViewIfNeeded()
    await fit('#birdBox')
    const credits = await el('#birdBox details').innerText()
    const links = await el('#birdBox details a').evaluateAll(anchors => anchors.map(a => a.getAttribute('href')))
    for (const href of [fact.source, fact.photoSource, fact.licenseUrl, song.source, song.licenseUrl]) {
      assert(links.includes(href), 'missing source for ' + id + ': ' + href)
    }
    for (const item of [fact.credit, fact.license, song.credit, song.license]) {
      assert(credits.includes(item), 'missing credit for ' + id + ': ' + item)
    }
  }

  try {
    await page.goto(app.href)
    await el('#loading').waitFor({ state: 'hidden' })
    await el('#birdBook').waitFor()
    await checkControls()
    await shot('grove')
    assert.equal(await el('#birdCount').innerText(), '0/4')
    assert.equal(await el('#birdAudio').getAttribute('aria-pressed'), 'false')
    assert.equal(await page.evaluate(() => window.birdPlayers.size), 0, 'audio must be opt-in')

    // A bird in flight is not a stable DOM target. Tap its projected position.
    await visitor()
    const hit = await el(visibleBird).first().evaluate(e => {
      const r = e.getBoundingClientRect()
      return { id: e.dataset.bird, x: r.left + r.width / 2, y: r.top + r.height / 2 }
    })
    if (mobile) await page.touchscreen.tap(hit.x, hit.y)
    else await page.mouse.click(hit.x, hit.y)
    await el('#songPreview').waitFor()
    assert.equal(await el('#birdTitle').innerText(), birdFacts[hit.id].name)
    assert.equal(await el('#birdCount').innerText(), '1/4')
    await close()

    // Pause flights to check a complete sequence without a timing race.
    await journal()
    assert(await el('#studyBirds').isChecked())
    await shot('journal')
    await el('#birdMotion').uncheck()
    await dialog.waitFor({ state: 'hidden' })
    await settle()
    assert.equal(await visitor(), ids[0])
    await press('#birdAudio')
    await audible(ids[0])
    assert.equal(await el('#birdAudio').getAttribute('aria-pressed'), 'true')
    await journal()
    await close()
    await press('#birdAudio')
    assert.equal(await el('#birdAudio').getAttribute('aria-pressed'), 'false')
    await quiet()

    for (const [i, id] of ids.entries()) {
      if (i) {
        await journal()
        await press('#nextBird')
        await dialog.waitFor({ state: 'hidden' })
        await settle()
      }
      assert.equal(await visitor(), id)
      await journal()
      await el('#birdBox [data-find]').press('Enter')
      await visit(id)
      await close()
    }
    assert.equal(await el('#birdCount').innerText(), '4/4')
    await journal()
    assert.equal(await el('#birdBox [data-note]:enabled').count(), 4)
    await shot('complete')
    await el('#studyBirds').uncheck()
    await dialog.waitFor({ state: 'hidden' })
    await settle()
    await checkControls()
    assert.equal(await visitor(), ids[0])
    await journal()
    assert(!await el('#studyBirds').isChecked())
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' })
    await page.reload()
    await el('#birdBook').waitFor()
    assert.equal(await el('#birdCount').innerText(), '4/4')
    assert.equal(await el('#birdAudio').getAttribute('aria-pressed'), 'false')
    for (const mode of ['split', 'storms', 'grove']) {
      await press('nav [data-mode="' + mode + '"]')
      await checkControls()
    }
    // Check the compact dock and the tablet layout on both sides of the breakpoint.
    const sizes = mobile ? [[320, 568], [375, 667], [430, 932]] : [[768, 1024], [1024, 768], [1280, 720]]
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height })
      await checkControls()
    }
    assert.deepEqual(errors, [])
    console.log(device, 'bird visits, audio, images, credits and journal passed')
  } catch (error) {
    await shot('failure').catch(() => {})
    if (errors.length) console.error(errors)
    throw error
  } finally {
    await page.close()
  }
}
try {
  await test(false)
  await test(true)
} finally {
  await browser.close()
}
