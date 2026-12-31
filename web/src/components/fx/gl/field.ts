import { Color, Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, WebGLRenderer } from 'three'
import { FULL, SILK, SWEEP } from './shaders'

/** A colour of the theme exactly as CSS paints it. */
export function tone(host: Element, name: string, or: string) {
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!; c.canvas.width = c.canvas.height = 1
  c.fillStyle = or; c.fillStyle = getComputedStyle(host).getPropertyValue(name).trim() || or; c.fillRect(0, 0, 1, 1)
  const [r, g, b] = c.getImageData(0, 0, 1, 1).data; return new Color().setRGB(r / 255, g / 255, b / 255, '' as never)
}
function stage(host: HTMLElement, fragmentShader: string, uniforms: ShaderMaterial['uniforms'], alpha: boolean) {
  const renderer = new WebGLRenderer({ alpha, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true })
  const material = new ShaderMaterial({ vertexShader: FULL, fragmentShader, uniforms, depthTest: false, depthWrite: false, transparent: alpha, premultipliedAlpha: true }), plane = new PlaneGeometry(2, 2), scene = new Scene(), camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  scene.add(new Mesh(plane, material)); const el = renderer.domElement; el.className = 'gl'; host.append(el)
  let quality = 0.8
  const fit = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5) * quality); renderer.setSize(w, h, false); (uniforms.uSize.value as Vector2).set(w, h) }
  const size = new ResizeObserver(fit); size.observe(host); fit()
  return { renderer, el, draw: () => renderer.render(scene, camera), coarser: () => { quality *= 0.65; fit(); return quality > 0.3 }, end: () => { size.disconnect(); plane.dispose(); material.dispose(); renderer.dispose(); renderer.forceContextLoss(); el.remove() } }
}

export function silk(host: HTMLElement) {
  const u = { uSize: { value: new Vector2(1, 1) }, uPoint: { value: new Vector2(0.75, 0.4) }, uTime: { value: Math.random() * 80 }, uHeat: { value: 0 }, uTap: { value: 0 }, uDeep: { value: tone(host, '--c-deep', '#001433') }, uNavy: { value: tone(host, '--c-navy', '#00204C') }, uGlow: { value: tone(host, '--c-gold', '#D59A32') }, uFlame: { value: tone(host, '--c-flame', '#FE8007') } }
  const s = stage(host, SILK, u, false), aim = new Vector2(0.75, 0.4), area = host.parentElement ?? host
  let frame = 0, last = 0, heat = 0, tap = 0, slow = 0, seen = true, dead = false
  const move = (e: PointerEvent) => { const r = host.getBoundingClientRect(); aim.set((e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height); heat = 1 }, out = () => { heat = 0 }, press = (e: PointerEvent) => { move(e); tap = 0.001 }
  const loop = (t: number) => {
    frame = requestAnimationFrame(loop); const gap = t - last
    if (gap < 24) return // about forty pictures a second are enough for silk
    last = t; if (host.closest('.swiper-slide[inert]')) return // a banner that is not shown rests
    const step = Math.min(gap, 80) / 1000
    if (gap < 400) { slow = slow * 0.95 + gap * 0.05; if (slow > 55) { slow = 0; if (!s.coarser()) { dead = true; stop() } } } // a weak device gets a coarser picture, then a still one
    u.uTime.value += step; u.uPoint.value.lerp(aim, 0.09); u.uHeat.value += (heat - u.uHeat.value) * 0.05; if (tap) { tap += step * 0.7; if (tap >= 1) tap = 0 } u.uTap.value = tap
    s.draw()
  }
  const go = () => { if (!frame && seen && !dead) { last = performance.now(); frame = requestAnimationFrame(loop) } }, stop = () => { cancelAnimationFrame(frame); frame = 0 }
  const eye = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) go(); else stop() }); eye.observe(host)
  const lost = (e: Event) => { e.preventDefault(); dead = true; stop(); s.el.style.opacity = '0' }
  s.el.addEventListener('webglcontextlost', lost); area.addEventListener('pointermove', move, { passive: true }); area.addEventListener('pointerleave', out); area.addEventListener('pointerdown', press, { passive: true })
  s.draw(); requestAnimationFrame(() => s.el.classList.add('is-on')); go()
  return () => { stop(); eye.disconnect(); s.el.removeEventListener('webglcontextlost', lost); area.removeEventListener('pointermove', move); area.removeEventListener('pointerleave', out); area.removeEventListener('pointerdown', press); s.end() }
}

/** Runs only while banners change; in between the canvas is empty and costs nothing. */
export function sweep(host: HTMLElement) {
  const u = { uSize: { value: new Vector2(1, 1) }, uTime: { value: 0 }, uGo: { value: 0 }, uWay: { value: 1 }, uFlame: { value: tone(host, '--c-flame', '#FE8007') } }, s = stage(host, SWEEP, u, true)
  s.renderer.setClearColor(0x000000, 0); let frame = 0, from = 0; s.el.classList.add('is-on')
  const loop = (t: number) => { const k = Math.min(1, (t - from) / 1150); u.uGo.value = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2; u.uTime.value = t / 1000; s.draw(); if (k < 1) frame = requestAnimationFrame(loop); else { frame = 0; s.renderer.clear() } }
  return { run: (way: number) => { cancelAnimationFrame(frame); u.uWay.value = way; from = performance.now(); frame = requestAnimationFrame(loop) }, end: () => { cancelAnimationFrame(frame); s.end() } }
}
