import { gsap } from 'gsap'
import { BoxGeometry, CanvasTexture, Color, DoubleSide, FrontSide, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, NoColorSpace, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Texture, WebGLRenderer } from 'three'
import { BOOK_F, BOOK_V } from './shaders'
import { tone } from './field'

const W = 2, H = 3, BOARD = 0.035
export type BookInfo = { image: HTMLImageElement; title: string; author?: string | null; pages?: number | null }
export type LiveBook = { open: (v: boolean) => void; turn: () => void; end: () => void }

/** The part of the picture that the flat cover on the page shows as well. */
function print(img: HTMLImageElement) {
  const c = document.createElement('canvas'), w = Math.min(1024, img.naturalWidth), h = Math.round(w * 1.5); c.width = w; c.height = h
  const k = Math.max(w / img.naturalWidth, h / img.naturalHeight); c.getContext('2d')!.drawImage(img, (w - img.naturalWidth * k) / 2, (h - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k); return c
}
function sheet(font: string, title: string, author: string, ink: string) {
  const c = document.createElement('canvas'); c.width = 640; c.height = 960; const x = c.getContext('2d')!; x.fillStyle = '#fbf6ea'; x.fillRect(0, 0, 640, 960); x.textAlign = 'center'; x.fillStyle = ink
  if (title) {
    x.font = `600 58px ${font}`; const lines: string[] = []; for (const w of title.split(' ')) { const t = lines.length ? `${lines[lines.length - 1]} ${w}` : w; if (lines.length && x.measureText(t).width < 500) lines[lines.length - 1] = t; else lines.push(w) }
    lines.slice(0, 5).forEach((l, i) => x.fillText(l, 320, 330 + i * 86)); x.fillStyle = '#d9822b'; x.fillRect(284, 330 + lines.length * 86 - 20, 72, 4); x.fillStyle = ink; x.font = `400 34px ${font}`; x.fillText(author, 320, 330 + lines.length * 86 + 60)
  }
  return c
}
function back(font: string, title: string, author: string, cloth: string) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 1200; const x = c.getContext('2d')!; x.fillStyle = cloth; x.fillRect(0, 0, 128, 1200); x.fillStyle = '#ffb347'; x.fillRect(0, 70, 128, 5); x.fillRect(0, 1125, 128, 5)
  x.translate(64, 600); x.rotate(Math.PI / 2); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; let size = 60; do { x.font = `600 ${size}px ${font}`; size -= 4 } while (size > 22 && x.measureText(title).width > 700); x.fillText(title, -90, 4); x.font = `400 32px ${font}`; x.fillText(author, 420, 4); return c
}

/** A book with boards, a spine and pages. At first it covers the flat picture exactly, then it comes to life. */
export function book(host: HTMLElement, cover: HTMLElement, info: BookInfo, changed: (open: boolean) => void): LiveBook {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true }), scene = new Scene(), camera = new PerspectiveCamera(24, 1, 0.1, 60), all = new Group(), body = new Group(), trash: { dispose: () => void }[] = []
  renderer.setClearColor(0x000000, 0); renderer.domElement.className = 'gl'; host.append(renderer.domElement)
  const font = getComputedStyle(cover).fontFamily || 'sans-serif', navy = tone(cover, '--c-navy', '#00204C'), hex = `rgb(${[navy.r, navy.g, navy.b].map((v) => Math.round(v * 255)).join(' ')})`, T = Math.min(0.55, Math.max(0.3, (info.pages ?? 200) / 600))
  const map = (c: HTMLCanvasElement) => { const t = new CanvasTexture(c); t.colorSpace = NoColorSpace; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); trash.push(t); return t }, none = new Texture(); trash.push(none)
  const cloth = (kind: number, more: { map?: Texture; color?: Color; curl?: number; alpha?: number } = {}) => { const m = new ShaderMaterial({ vertexShader: BOOK_V, fragmentShader: BOOK_F, side: more.curl ? DoubleSide : FrontSide, transparent: kind === 4, depthWrite: kind !== 4, uniforms: { uMap: { value: more.map ?? none }, uKind: { value: kind }, uColor: { value: more.color ?? navy }, uAlpha: { value: more.alpha ?? 0 }, uTurn: { value: 0 }, uCurl: { value: more.curl ?? 0 }, uWide: { value: W } } }); trash.push(m); return m }
  const box = (w: number, h: number, d: number) => { const g = new BoxGeometry(w, h, d); trash.push(g); return g }
  const plain = cloth(0), paper = new Color(0.985, 0.965, 0.92), edge = cloth(2, { color: paper }), blank = cloth(3, { map: map(sheet(font, '', '', hex)) }), first = map(sheet(font, info.title, info.author ?? '', hex))
  const hinge = new Group(); hinge.position.set(-W / 2, 0, T / 2); const front = new Mesh(box(W, H, BOARD), [plain, plain, plain, plain, cloth(1, { map: map(print(info.image)) }), blank]); front.position.set(W / 2, 0, BOARD / 2); hinge.add(front)
  const rear = new Mesh(box(W, H, BOARD), plain); rear.position.z = -T / 2 - BOARD / 2
  const spine = new Mesh(box(BOARD, H, T + BOARD * 2), [plain, cloth(3, { map: map(back(font, info.title, info.author ?? '', hex)) }), plain, plain, plain, plain]); spine.position.x = -W / 2 - BOARD / 2
  const block = new Mesh(box(W - 0.05, H - 0.08, T), [edge, plain, edge, edge, cloth(3, { map: first }), plain]); block.position.x = -0.02
  const leaf = new PlaneGeometry(W - 0.1, H - 0.13, 24, 1); leaf.translate((W - 0.1) / 2, 0, 0); trash.push(leaf)
  const leaves = [0, 1, 2].map((i) => { const m = cloth(3, { map: i ? blank.uniforms.uMap.value : first, curl: 1 }), s = new Mesh(leaf, m); s.position.set(-W / 2 + 0.01, 0, T / 2 - 0.004 + (2 - i) * 0.0035); s.visible = false; body.add(s); return s })
  const ground = new PlaneGeometry(W * 1.4, H * 1.2), shade = cloth(4, { color: new Color(0, 0.04, 0.12) }), shadow = new Mesh(ground, shade); trash.push(ground); shadow.position.set(0.04, -0.16, -T / 2 - 0.5); shadow.renderOrder = -1
  body.add(hinge, rear, spine, block); all.add(body); scene.add(shadow, all)
  const s = { yaw: 0, pitch: 0, size: 1, x: 0, lid: 0, live: 0 }, spin = { x: 0, y: 0, vx: 0, vy: 0 }, lean = { x: 0, y: 0 }
  let frame = 0, seen = true, opened = false, held: { id: number; x: number; y: number; far: number } | null = null, rest = 0, time = 0, last = 0
  // The front board stands exactly where the flat cover is.
  const fit = () => { const a = host.getBoundingClientRect(), b = cover.getBoundingClientRect(); if (!a.width || !b.height) return; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(a.width, a.height, false); camera.aspect = a.width / a.height; const high = H * a.height / b.height; camera.position.z = T / 2 + BOARD + high / 2 / Math.tan(camera.fov * Math.PI / 360); camera.updateProjectionMatrix() }
  const size = new ResizeObserver(fit); size.observe(host); fit()
  const draw = (t: number) => {
    frame = requestAnimationFrame(draw); const step = Math.min(50, t - last) / 1000; last = t; time += step
    if (!held) { spin.x += spin.vx; spin.y += spin.vy; spin.vx *= 0.94; spin.vy *= 0.9; if (t > rest) { const whole = Math.round(spin.x / (Math.PI * 2)) * Math.PI * 2; spin.x += (whole - spin.x) * 0.04; spin.y *= 0.95 } }
    const sway = Math.sin(time * 0.7) * 0.07 * s.live
    all.rotation.y += (s.yaw + sway + lean.x * 0.35 * s.live + spin.x - all.rotation.y) * 0.14; all.rotation.x += (s.pitch + Math.cos(time * 0.55) * 0.02 * s.live + lean.y * 0.18 * s.live + spin.y - all.rotation.x) * 0.14
    all.scale.setScalar(s.size); all.position.x = s.x; hinge.rotation.y = -s.lid * 2.75
    leaves.forEach((l, i) => { l.material.uniforms.uTurn.value = Math.max(0, Math.min(1, s.lid * 1.45 - 0.18 - i * 0.14)) * (0.93 - i * 0.03); l.visible = s.lid > 0.02 })
    shade.uniforms.uAlpha.value = 0.34 * (0.35 + 0.65 * s.live); shadow.scale.set(s.size * (1 + s.lid * 0.62), s.size * (1 + s.lid * 0.2), 1)
    renderer.render(scene, camera)
  }
  const go = () => { if (!frame && seen) { last = performance.now(); frame = requestAnimationFrame(draw) } }, stop = () => { cancelAnimationFrame(frame); frame = 0 }
  const eye = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) go(); else stop() }); eye.observe(cover)
  const open = (v: boolean) => { if (v === opened) return; opened = v; changed(v); spin.vx = spin.vy = 0; rest = 0; gsap.to(s, { lid: v ? 1 : 0, duration: 1.5, ease: 'power2.inOut', overwrite: 'auto' }); gsap.to(s, { size: v ? 0.62 : 1, x: v ? 0.6 : 0, yaw: v ? -0.1 : 0.44, pitch: v ? 0.3 : 0.06, duration: 1.4, ease: 'power3.inOut' }) }
  const down = (e: PointerEvent) => { if (e.button) return; held = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 }; spin.vx = spin.vy = 0; if (e.pointerType === 'mouse') cover.setPointerCapture(e.pointerId) }
  const move = (e: PointerEvent) => { const r = cover.getBoundingClientRect(); if (e.pointerType === 'mouse') { lean.x = (e.clientX - r.left) / r.width - 0.5; lean.y = (e.clientY - r.top) / r.height - 0.5 } if (!held || e.pointerId !== held.id) return; const dx = e.clientX - held.x, dy = e.clientY - held.y; held.x = e.clientX; held.y = e.clientY; held.far += Math.abs(dx) + Math.abs(dy); spin.vx = dx * 0.009; spin.vy = Math.max(-0.02, Math.min(0.02, dy * 0.003)); spin.x += spin.vx; spin.y = Math.max(-0.7, Math.min(0.7, spin.y + spin.vy)) }
  const up = (e: PointerEvent) => { if (!held || e.pointerId !== held.id) return; const tap = held.far < 7 && e.type === 'pointerup'; held = null; rest = performance.now() + 2200; if (tap) open(!opened) }, leave = () => { lean.x = lean.y = 0 }
  const on: [string, (e: never) => void][] = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['pointerleave', leave]]; on.forEach(([k, f]) => cover.addEventListener(k, f as EventListener))
  renderer.render(scene, camera); requestAnimationFrame(() => { renderer.domElement.classList.add('is-on'); cover.dataset.live = '' }); go()
  gsap.to(s, { yaw: 0.44, pitch: 0.06, live: 1, duration: 1.8, delay: 0.35, ease: 'power3.out' })
  return { open, turn: () => { rest = performance.now() + 1500; gsap.to(spin, { x: spin.x + Math.PI * 2, duration: 1.8, ease: 'power2.inOut' }) }, end: () => { stop(); gsap.killTweensOf([s, spin]); eye.disconnect(); size.disconnect(); on.forEach(([k, f]) => cover.removeEventListener(k, f as EventListener)); delete cover.dataset.live; trash.forEach((x) => x.dispose()); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove() } }
}
