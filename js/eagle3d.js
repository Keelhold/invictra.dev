// The living eagle: the approved eagle image on a relief plane in WebGL. Nothing turns; only the light moves.
// Loaded by proof.js after first paint, and only on devices that can afford it.
import {WebGLRenderer, Scene, OrthographicCamera, Mesh, PlaneGeometry, ShaderMaterial, Texture, CanvasTexture, Vector3} from '/vendor/three/three.min.js';

const VERT = `
uniform sampler2D map; varying vec2 vUv; varying vec3 vP;
void main(){ vUv = uv; vec3 p = position; p.z += texture2D(map, uv).a * .035; vP = p;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`;

const FRAG = `
uniform sampler2D map, fp; uniform vec3 L; uniform vec2 px;
varying vec2 vUv; varying vec3 vP;
float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
// relief height from the image itself: soft plate edges (alpha from a blurrier mip level) plus bright tiles over dark gaps
float H(vec2 uv){ return texture2D(map, uv, 2.).a * .55 + dot(texture2D(map, uv).rgb, vec3(.15)); }
void main(){
  vec4 b = texture2D(map, vUv); if (b.a < .02) discard;
  vec3 c = b.rgb / b.a;
  vec2 d = px * 1.5;
  vec3 n = normalize(vec3(-(H(vUv + vec2(d.x, 0.)) - H(vUv - vec2(d.x, 0.))) / (140. * d.x),
                          -(H(vUv + vec2(0., d.y)) - H(vUv - vec2(0., d.y))) / (140. * d.y), 1.));
  float gold = smoothstep(.10, .22, c.r - c.b) * smoothstep(.03, .09, c.g - c.b);     // beak, keys
  float red = smoothstep(.22, .38, c.r - c.g) * (1. - gold);                          // wing tips
  float white = smoothstep(.80, .90, min(c.r, min(c.g, c.b)));                       // head
  float f = texture2D(fp, vUv).a;                                                     // fingerprint tiles
  float lum = dot(c, vec3(.3, .59, .11));
  c = mix(c, vec3(1., .78, .42) * (lum * 1.1 + .1), f);
  gold = max(gold, f);
  float metal = clamp(1. - red * .75 - white * .85, 0., 1.);
  vec3 l = normalize(L - vP), h = normalize(l + vec3(0., 0., 1.));
  float diff = max(dot(n, l), 0.);
  float grain = .7 + .6 * rnd(vec2(floor(vUv.y * 1400.), floor(vUv.x * 18.)));        // brushed, horizontal
  vec3 T = normalize(vec3(1., 0., 0.) - n * n.x);
  float th = dot(T, h);
  float spec = pow(max(dot(n, h), 0.), 60.) * .8 + pow(sqrt(max(1. - th * th, 0.)), 320.) * .22 * grain;
  vec3 tint = mix(vec3(1.), vec3(1., .84, .55), gold);
  vec3 col = min(c * (.62 + .44 * diff) + spec * tint * (metal * .5 + .06), vec3(1.));
  gl_FragColor = vec4(col * b.a, b.a);
}`;

export async function start({box, img: shown, fpCanvas, onFail}) {
  // a fresh copy of the shown file (from cache): with srcset 2x, the <img> reports half its real pixel size
  const img = new Image(); img.src = shown.currentSrc || shown.src; await img.decode();
  const canvas = document.createElement('canvas');
  canvas.className = 'live'; canvas.setAttribute('aria-hidden', 'true');
  const renderer = new WebGLRenderer({canvas, alpha: true, antialias: true, powerPreference: 'low-power', premultipliedAlpha: true, preserveDrawingBuffer: true});
  const aspect = img.naturalWidth / img.naturalHeight;
  const cam = new OrthographicCamera(-aspect / 2, aspect / 2, .5, -.5, .1, 10); cam.position.z = 2;
  const map = new Texture(img); map.premultiplyAlpha = true; map.needsUpdate = true;
  const fp = new CanvasTexture(fpCanvas);
  const L = new Vector3(.3, .35, .75);
  const mat = new ShaderMaterial({vertexShader: VERT, fragmentShader: FRAG, transparent: true,
    uniforms: {map: {value: map}, fp: {value: fp}, L: {value: L}, px: {value: [1 / img.naturalWidth, 1 / img.naturalHeight]}}});
  const scene = new Scene(); scene.add(new Mesh(new PlaneGeometry(aspect, 1, 240, 216), mat));
  box.appendChild(canvas);

  const size = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(box.clientWidth, box.clientWidth / aspect, false); };
  size(); const ro = new ResizeObserver(size); ro.observe(box);

  // The light: follows the pointer (or device tilt), drifts slowly when left alone. Always eased, never sudden.
  const goal = {x: .3, y: .35}; let lastInput = -1e9;
  const flip = getComputedStyle(box).transform.startsWith('matrix(-1') ? -1 : 1;   // the mark is mirrored by CSS: keep the light on the cursor's side
  const aim = (x, y) => { goal.x = Math.max(-1, Math.min(1, x)); goal.y = Math.max(-1, Math.min(1, y)); lastInput = performance.now(); };
  const onMove = e => { const r = box.getBoundingClientRect(); aim(flip * (e.clientX - r.left - r.width / 2) / (innerWidth / 2), -(e.clientY - r.top - r.height / 2) / (innerHeight / 2)); };
  const onTilt = e => { if (e.gamma != null) aim(flip * e.gamma / 30, (45 - e.beta) / 30); };
  addEventListener('pointermove', onMove, {passive: true}); addEventListener('deviceorientation', onTilt, {passive: true});

  let raf = 0, visible = true, frames = [], last = 0, live = false;
  const loop = now => {
    raf = requestAnimationFrame(loop);
    if (now - lastInput > 2500) { const s = now / 1000; goal.x = Math.sin(s * .21) * .55; goal.y = .25 + Math.sin(s * .13 + 1) * .3; }
    L.x += (goal.x * 1.3 - L.x) * .035; L.y += (goal.y * 1.3 - L.y) * .035;
    renderer.render(scene, cam);
    if (!live) { live = true; box.classList.add('is-live'); }
    if (frames.length < 45) {           // slow device: give the still image back
      if (last) frames.push(now - last);
      last = now;
      if (frames.length === 45 && frames.slice().sort((a, b) => a - b)[22] > 34) { stop(); onFail && onFail('slow'); }
    }
  };
  const run = () => { cancelAnimationFrame(raf); if (visible && !document.hidden) { last = 0; raf = requestAnimationFrame(loop); } };
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }); io.observe(box);
  const onVis = () => run(); document.addEventListener('visibilitychange', onVis);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); onFail && onFail('context lost'); });

  function stop() {
    cancelAnimationFrame(raf); io.disconnect(); ro.disconnect();
    removeEventListener('pointermove', onMove); removeEventListener('deviceorientation', onTilt);
    document.removeEventListener('visibilitychange', onVis);
    box.classList.remove('is-live'); canvas.remove(); renderer.dispose();
  }
  run();
  return {redrawFingerprint: () => { fp.needsUpdate = true; }, stop};
}
