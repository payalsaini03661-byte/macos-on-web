const DEFAULT_WIDTH = 145.2;
const DEFAULT_HEIGHT = 69.86;
const ANIM_DURATION = 650;
const SCISSOR_PAD = 48;

const vertexSource = `
  attribute vec2 a_position;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

const fragmentSource = `
  precision highp float;

  uniform vec2 u_resolution;
  uniform float u_dpr;
  uniform vec2 u_center;
  uniform vec2 u_size;
  uniform float u_anim;
  uniform float u_scale;
  uniform float u_hasPointer;
  uniform sampler2D u_bgTex;
  uniform vec2 u_texSize;
  uniform vec2 u_viewportCSS;
  uniform float u_hasTex;

  float rawRoundedBox(vec2 p, vec2 halfInner, float r) {
    vec2 q = abs(p) - halfInner;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  float rawShape(vec2 p, vec2 halfInner, float r, float halfH) {
    vec2 pp = p;
    if (u_hasPointer > 0.5 && pp.y < 0.0) {
      float bump = 6.2 * exp(-(pp.x * pp.x) / (2.0 * 4.4 * 4.4));
      float bottomWeight = smoothstep(0.0, -halfH * 0.5, pp.y);
      pp.y += bump * bottomWeight;
    }
    return rawRoundedBox(pp, halfInner, r);
  }

  vec2 shapeGrad(vec2 p, vec2 halfInner, float r, float halfH) {
    float e = 0.05;
    return vec2(
      rawShape(p + vec2(e, 0.0), halfInner, r, halfH) - rawShape(p - vec2(e, 0.0), halfInner, r, halfH),
      rawShape(p + vec2(0.0, e), halfInner, r, halfH) - rawShape(p - vec2(0.0, e), halfInner, r, halfH)
    ) / (2.0 * e);
  }

  float shapeSDF(vec2 p, vec2 halfInner, float r, float halfH) {
    float f = rawShape(p, halfInner, r, halfH);
    vec2 grad = shapeGrad(p, halfInner, r, halfH);
    return f / max(length(grad), 1e-4);
  }

  // Virtual studio environment around the #808080 backdrop for refraction & reflection
  vec3 sampleEnv(vec3 dir) {
    vec3 baseGrey = vec3(0.50196); // #808080
    float topLight = smoothstep(-0.3, 0.9, dir.y);
    float sideLight = smoothstep(-0.8, 0.8, -dir.x * 0.35 + dir.y * 0.65);
    return mix(baseGrey * 0.72, baseGrey * 1.45, topLight * 0.65 + sideLight * 0.35);
  }

  // Map CSS pixel position to cover-fitted background texture UV
  vec3 sampleBgTex(vec2 cssPos) {
    if (u_hasTex < 0.5) return vec3(0.50196);
    float scale = max(u_viewportCSS.x / u_texSize.x, u_viewportCSS.y / u_texSize.y);
    vec2 renderedSize = u_texSize * scale;
    vec2 uv = (cssPos - (u_viewportCSS - renderedSize) * 0.5) / renderedSize;
    return texture2D(u_bgTex, clamp(uv, 0.0, 1.0)).rgb;
  }

  // Smooth 2D Gaussian blur of the backdrop image
  vec3 sampleBgBlurred(vec2 cssPos, float sigma) {
    vec3 sum = vec3(0.0);
    float totalW = 0.0;
    float invTwoSigSq = 1.0 / (2.0 * sigma * sigma);
    float stepSize = max(sigma * 0.75, 0.75);
    for (int ix = -2; ix <= 2; ix++) {
      for (int iy = -2; iy <= 2; iy++) {
        vec2 off = vec2(float(ix), float(iy)) * stepSize;
        float w = exp(-dot(off, off) * invTwoSigSq);
        sum += sampleBgTex(cssPos + off) * w;
        totalW += w;
      }
    }
    return sum / totalW;
  }

  void main() {
    vec2 fragCSS = vec2(gl_FragCoord.x / u_dpr, (u_resolution.y - gl_FragCoord.y) / u_dpr);
    vec2 p = fragCSS - u_center;
    p.y = -p.y;

    float rimAppear = smoothstep(0.0, 0.38, u_anim);
    float bodyAppear = smoothstep(0.15, 0.72, u_anim);
    float lensForm = smoothstep(0.0, 0.55, u_anim);

    vec2 size = u_size * u_scale;
    float halfH = size.y * 0.5;
    float r = u_hasPointer > 0.5 ? min(halfH, size.x * 0.5) : min(size.y * 0.30, size.x * 0.5);
    vec2 halfInner = max(size * 0.5 - vec2(r), vec2(0.0));
    float halfStraight = halfInner.x;

    float dist = shapeSDF(p, halfInner, r, halfH);
    float aa = 1.0 / u_dpr;

    // 1. Subtle, Tight Shadow Layer (underneath dock)
    float shadowDist = shapeSDF(p + vec2(0.0, 3.0), halfInner, r, halfH);
    float shadow = exp(-max(shadowDist, 0.0) * 0.16) * 0.10;
    float outsideMask = smoothstep(-aa * 0.5, aa * 0.5, dist);

    // 2. Tight 3D Lens Normal for Crisp Glass Rim
    vec2 grad = shapeGrad(p, halfInner, r, halfH);
    float gLen = length(grad);
    vec2 n2d = gLen > 1e-4 ? grad / gLen : vec2(0.0, 1.0);

    float bevelWidth = 6.0;
    float edge = clamp(1.0 + dist / bevelWidth, 0.0, 1.0);
    float slope = pow(edge, 2.2) * 0.85 * lensForm;
    vec3 N = normalize(vec3(n2d * slope, sqrt(max(1.0 - slope * slope, 0.0))));
    vec3 V = vec3(0.0, 0.0, 1.0);

    // 3. Real Backdrop Blur + Snell's Law Curved-Rim Refraction
    vec3 bgBlurred = sampleBgBlurred(fragCSS, 2.0);

    // Outward normal in CSS coordinates (p.y was negated)
    vec2 n2dCSS = vec2(n2d.x, -n2d.y);
    float rimBevel = 16.0;
    float rimLinear = clamp(1.0 + dist / rimBevel, 0.0, 1.0);
    float rimSmooth = smoothstep(0.0, 1.0, rimLinear);
    float rimSlope = rimSmooth * 0.92 * lensForm;
    vec3 N_rim = normalize(vec3(n2dCSS * rimSlope, sqrt(max(1.0 - rimSlope * rimSlope, 0.0))));

    vec3 rayR = refract(-V, N_rim, 1.0 / 1.41);
    vec3 rayG = refract(-V, N_rim, 1.0 / 1.45);
    vec3 rayB = refract(-V, N_rim, 1.0 / 1.49);

    float glassThickness = 72.0;
    vec2 offR = (rayR.xy / max(abs(rayR.z), 0.35)) * glassThickness;
    vec2 offG = (rayG.xy / max(abs(rayG.z), 0.35)) * glassThickness;
    vec2 offB = (rayB.xy / max(abs(rayB.z), 0.35)) * glassThickness;

    vec3 bgRefracted = vec3(
      sampleBgBlurred(fragCSS + offR, 2.2).r,
      sampleBgBlurred(fragCSS + offG, 2.2).g,
      sampleBgBlurred(fragCSS + offB, 2.2).b
    );

    // 4. Transparent Optical Glass Shading (pure refraction/blur + neutral Fresnel sheen)
    float fresnel = 0.0375 + 0.9625 * pow(max(1.0 - max(dot(N, V), 0.0), 1e-4), 4.0);
    vec3 baseGlass = mix(bgBlurred, bgRefracted, rimSmooth * rimSmooth);
    if (u_hasPointer > 0.5) {
      float tipLuma = dot(baseGlass, vec3(0.2126, 0.7152, 0.0722));
      float tipDark = 1.0 - smoothstep(0.0, 0.42, tipLuma);
      float tipBlack = 1.0 - smoothstep(0.0, 0.20, tipLuma);
      vec3 ambientGather = mix(bgBlurred, bgRefracted, 0.50);
      baseGlass = mix(baseGlass, ambientGather, 0.20 * tipDark);
      baseGlass = baseGlass * (1.0 + 0.24 * tipDark) + vec3(0.085 * tipBlack);
    }
    float rimSheen = fresnel * 0.24 * rimSmooth;
    vec3 tintedGlass = clamp(baseGlass * (1.0 + rimSheen) + vec3(0.025 * fresnel * rimSmooth), 0.0, 1.0);
    float bodyMask = 1.0 - smoothstep(-aa * 0.5, aa * 0.5, dist);
    float glassAlpha = bodyMask * bodyAppear;

    // 5. Top & Bottom Specular Border (adaptive greyish-silver to subtle hue-tinted rim)
    float yNorm = clamp(abs(p.y) / halfH, 0.0, 1.0);
    float whiteArc = smoothstep(0.085, 0.995, yNorm);
    float thicknessArc = smoothstep(0.085, 0.60, yNorm);
    float tipFade = smoothstep(0.085, 0.22, yNorm);
    float borderWidth = mix(0.418, 0.792, pow(thicknessArc, 1.3)) * tipFade;
    float whiteOuter = 1.0 - smoothstep(-0.55 - aa * 0.5, -0.55 + aa * 0.5, dist);
    float whiteInner = smoothstep(-0.55 - borderWidth - aa * 0.5, -0.55 - borderWidth + aa * 0.5, dist);
    float focusSpan = max(halfStraight, halfH * 0.6);
    float centerFocus = exp(-(p.x * p.x) / (2.0 * pow(focusSpan * 1.02, 2.0)));
    float pureWhiteFactor = centerFocus * pow(whiteArc, 1.2);

    vec3 bgRimSample = mix(sampleBgTex(fragCSS), bgRefracted, 0.35);
    float bgLuma = dot(bgRimSample, vec3(0.2126, 0.7152, 0.0722));
    float maxC = max(bgRimSample.r, max(bgRimSample.g, bgRimSample.b));
    float minC = min(bgRimSample.r, min(bgRimSample.g, bgRimSample.b));
    float bgSat = maxC - minC;

    float darkRegion = 1.0 - smoothstep(0.0, 0.30, bgLuma);
    float brightRegion = smoothstep(0.60, 0.96, bgLuma);
    float satWeight = smoothstep(0.06, 0.50, bgSat);
    float lumaNorm = smoothstep(0.05, 0.88, bgLuma);

    vec3 vividRim = clamp(bgRimSample + (bgRimSample - vec3(bgLuma)) * 0.45, 0.0, 1.0);
    float rimPeak = max(vividRim.r, max(vividRim.g, vividRim.b));
    vec3 brightHue = clamp(vividRim / max(rimPeak, 0.25), 0.0, 1.0);

    vec3 greyBase = mix(vec3(0.68), vec3(0.92), lumaNorm);
    float hueBlend = 0.28 * satWeight * (1.0 - 0.50 * darkRegion) * (1.0 - 0.40 * brightRegion);
    vec3 borderColor = mix(greyBase, brightHue, hueBlend);
    vec3 glowColor = mix(greyBase, brightHue, hueBlend * 0.80);

    float adaptiveVis = clamp(0.92 - 0.18 * darkRegion + 0.24 * brightRegion + 0.14 * satWeight, 0.70, 1.30);
    float borderOpacity = mix(0.14, 0.42, pureWhiteFactor) * adaptiveVis * tipFade;
    float borderAlpha = whiteOuter * whiteInner * borderOpacity * rimAppear;

    float glowEnergy = mix(0.18, 0.38, lumaNorm) * (1.0 + 0.18 * satWeight);
    float sigma = max(halfStraight, halfH * 0.6) * 1.08;
    float centerMask = exp(-(p.x * p.x) / (2.0 * sigma * sigma)) * smoothstep(0.18, 0.86, yNorm);
    float innerDist = min(dist, 0.0);
    float tightFeather = exp(innerDist * 0.36) * 0.185 * glowEnergy;
    float softWash = exp(innerDist * 0.12) * 0.125 * glowEnergy;
    float rimGlow = (tightFeather + softWash) * bodyMask * centerMask * bodyAppear;

    // 6. Outer Edge Arc (adaptive contrast hairline)
    float blackTaper = 1.0 - smoothstep(0.15, 0.985, yNorm);
    float safeTaper = max(blackTaper, 1e-4);
    float blackFade = smoothstep(0.0, 0.01, blackTaper);
    float blackWidth = 0.72 * pow(safeTaper, 0.9) * blackFade;
    float blackOuter = 1.0 - smoothstep(blackWidth - 0.25 - aa * 0.75, blackWidth - 0.25 + aa * 0.75, dist);
    float blackInner = smoothstep(-0.25 - aa * 0.75, -0.25 + aa * 0.75, dist);

    vec3 blackColor = vividRim * 0.15;
    float blackOpacity = clamp(0.38 - 0.06 * darkRegion + 0.12 * brightRegion, 0.28, 0.52) * pow(safeTaper, 0.75) * blackFade;
    float blackBorderAlpha = blackOuter * blackInner * blackOpacity * rimAppear;

    // Composite: shadow outside, tinted glass inside, subtle dark hairline + crisp white specular
    vec4 color = vec4(0.0, 0.0, 0.0, shadow * outsideMask * rimAppear);
    color.rgb = mix(color.rgb, tintedGlass, glassAlpha);
    color.a = max(color.a, glassAlpha);

    color.rgb = mix(color.rgb, glowColor, rimGlow);
    color.a = max(color.a, rimGlow);

    color.rgb = mix(color.rgb, blackColor, blackBorderAlpha);
    color.a = max(color.a, blackBorderAlpha);

    color.rgb = mix(color.rgb, borderColor, borderAlpha);
    color.a = max(color.a, borderAlpha);

    gl_FragColor = color;
  }
`;

let nextInstanceId = 1;
const instances = new Set();
let renderer = null;
let bgSource = null;
let stylesInjected = false;
let resizeBound = false;

function injectStyles() {
  if (stylesInjected) return;
  stylesInjected = true;
  if (document.getElementById("lg-pill-styles")) return;

  const style = document.createElement("style");
  style.id = "lg-pill-styles";
  style.textContent = `
    .lg-pill-canvas {
      display: block;
      position: fixed;
      inset: 0;
      width: 100%;
      height: 100%;
      z-index: 1;
      pointer-events: none;
      touch-action: none;
    }

    .lg-pill-content {
      position: fixed;
      top: 0;
      left: 0;
      width: ${DEFAULT_WIDTH}px;
      height: ${DEFAULT_HEIGHT}px;
      transform: translate(-50%, -50%);
      z-index: 2;
      display: flex;
      align-items: center;
      padding: 0 12px;
      gap: 10px;
      border-radius: 22px;
      pointer-events: auto;
      cursor: grab;
      touch-action: none;
      user-select: none;
      box-sizing: border-box;
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif;
    }

    .lg-pill-content * {
      box-sizing: border-box;
    }

    .lg-pill-badge {
      width: 42px;
      height: 42px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.20);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      overflow: hidden;
    }

    .lg-pill-badge > svg,
    .lg-pill-badge > img {
      width: 57.14%;
      height: 57.14%;
      display: block;
      object-fit: contain;
    }

    .lg-pill-text {
      display: flex;
      flex-direction: column;
      justify-content: center;
      line-height: 1.18;
      min-width: 0;
    }

    .lg-pill-title {
      color: rgba(255, 255, 255, 0.94);
      font-size: 13.5px;
      font-weight: 600;
      letter-spacing: -0.01em;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .lg-pill-status {
      color: rgba(255, 255, 255, 0.80);
      font-size: 12.5px;
      font-weight: 400;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  `;
  document.head.appendChild(style);
}

function defaultIconSVG(maskId) {
  return `
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none">
      <defs>
        <mask id="${maskId}">
          <rect width="24" height="24" fill="white" />
          <line x1="4.2" y1="4.2" x2="19.8" y2="19.8" stroke="black" stroke-width="3.2" stroke-linecap="round" />
        </mask>
      </defs>
      <g mask="url(#${maskId})" stroke="#ffffff" stroke-width="1.65" stroke-linecap="round">
        <path d="M 6.34 17.66 A 8 8 0 1 1 17.66 17.66" />
        <path d="M 8.29 15.71 A 5.25 5.25 0 1 1 15.71 15.71" />
        <path d="M 10.23 13.77 A 2.5 2.5 0 1 1 13.77 13.77" />
      </g>
      <circle cx="12" cy="12" r="1.05" fill="#ffffff" mask="url(#${maskId})" />
      <line x1="4.5" y1="4.5" x2="19.5" y2="19.5" stroke="#ffffff" stroke-width="1.7" stroke-linecap="round" />
    </svg>
  `;
}

function initRenderer(preferredCanvas) {
  if (renderer) return renderer;

  let canvas = preferredCanvas || null;
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.className = "lg-pill-canvas";
    document.body.appendChild(canvas);
  }

  const gl = canvas.getContext("webgl", { alpha: true, antialias: true });
  if (!gl) return null;

  function createShader(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  }

  const program = gl.createProgram();
  gl.attachShader(program, createShader(gl.VERTEX_SHADER, vertexSource));
  gl.attachShader(program, createShader(gl.FRAGMENT_SHADER, fragmentSource));
  gl.linkProgram(program);
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW
  );

  const posLoc = gl.getAttribLocation(program, "a_position");
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

  const bgTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, bgTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255]));

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  renderer = {
    canvas,
    gl,
    bgTex,
    bgTexWidth: 1,
    bgTexHeight: 1,
    hasBgTex: 0,
    liveSource: null,
    locs: {
      res: gl.getUniformLocation(program, "u_resolution"),
      dpr: gl.getUniformLocation(program, "u_dpr"),
      center: gl.getUniformLocation(program, "u_center"),
      size: gl.getUniformLocation(program, "u_size"),
      anim: gl.getUniformLocation(program, "u_anim"),
      scale: gl.getUniformLocation(program, "u_scale"),
      hasPointer: gl.getUniformLocation(program, "u_hasPointer"),
      bgTex: gl.getUniformLocation(program, "u_bgTex"),
      texSize: gl.getUniformLocation(program, "u_texSize"),
      viewportCSS: gl.getUniformLocation(program, "u_viewportCSS"),
      hasTex: gl.getUniformLocation(program, "u_hasTex"),
    },
  };

  if (bgSource !== null) {
    setPillBackground(bgSource);
  }

  if (!resizeBound) {
    resizeBound = true;
    window.addEventListener("resize", () => {
      for (const inst of instances) {
        inst._clamp();
      }
      renderAll();
    });
  }

  return renderer;
}

function uploadTexture(source, width, height, shouldRender = true) {
  if (!renderer) return;
  const { gl, bgTex } = renderer;
  renderer.bgTexWidth = width || 1;
  renderer.bgTexHeight = height || 1;
  renderer.hasBgTex = 1;
  gl.bindTexture(gl.TEXTURE_2D, bgTex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  if (shouldRender) renderAll();
}

export function setPillBackground(source) {
  bgSource = source || null;
  if (!renderer) return;
  if (!source) {
    renderer.liveSource = null;
    renderer.hasBgTex = 0;
    renderAll();
    return;
  }
  if (typeof source === "string") {
    renderer.liveSource = null;
    const img = new Image();
    img.onload = () => uploadTexture(img, img.naturalWidth, img.naturalHeight);
    img.src = source;
    return;
  }
  if (source instanceof HTMLImageElement) {
    renderer.liveSource = null;
    if (source.complete && source.naturalWidth) {
      uploadTexture(source, source.naturalWidth, source.naturalHeight);
    } else {
      source.addEventListener("load", () => uploadTexture(source, source.naturalWidth, source.naturalHeight), { once: true });
    }
    return;
  }
  if (source instanceof HTMLCanvasElement || source instanceof HTMLVideoElement) {
    renderer.liveSource = source instanceof HTMLVideoElement ? source : null;
    const w = source.width || source.videoWidth || 0;
    const h = source.height || source.videoHeight || 0;
    if (w > 0 && h > 0) {
      uploadTexture(source, w, h);
    }
    return;
  }
  renderer.liveSource = null;
  const w = source.width || 1;
  const h = source.height || 1;
  uploadTexture(source, w, h);
}

function smoothstepJS(edge0, edge1, x) {
  const t = Math.min(Math.max((x - edge0) / (edge1 - edge0), 0), 1);
  return t * t * (3 - 2 * t);
}

function springOut(t) {
  if (t >= 1) return 1;
  if (t <= 0) return 0;
  return 1 - Math.exp(-7.5 * t) * Math.cos(8.5 * t);
}

function renderAll() {
  if (!renderer) return;
  if (renderer.liveSource) {
    const lw = renderer.liveSource.width || renderer.liveSource.videoWidth || 0;
    const lh = renderer.liveSource.height || renderer.liveSource.videoHeight || 0;
    if (lw > 0 && lh > 0) {
      uploadTexture(renderer.liveSource, lw, lh, false);
    }
  }
  const { canvas, gl, locs, bgTex, bgTexWidth, bgTexHeight, hasBgTex } = renderer;
  const dpr = window.devicePixelRatio || 1;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.floor(vw * dpr);
  const height = Math.floor(vh * dpr);

  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  gl.disable(gl.SCISSOR_TEST);
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clearColor(0.0, 0.0, 0.0, 0.0);
  gl.clear(gl.COLOR_BUFFER_BIT);

  gl.uniform2f(locs.res, canvas.width, canvas.height);
  gl.uniform1f(locs.dpr, dpr);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, bgTex);
  gl.uniform1i(locs.bgTex, 0);
  gl.uniform2f(locs.texSize, bgTexWidth, bgTexHeight);
  gl.uniform2f(locs.viewportCSS, vw, vh);
  gl.uniform1f(locs.hasTex, hasBgTex);

  gl.enable(gl.SCISSOR_TEST);

  for (const inst of instances) {
    if (!inst._visible) {
      inst._syncDOM(1, 0);
      continue;
    }

    const anim = inst._animProgress;
    const baseScale = anim >= 1 ? 1 : 0.88 + 0.12 * springOut(anim);
    const scale = baseScale * inst._pulseScale;
    const { x, y } = inst._pos;
    const w = inst._width;
    const h = inst._height;

    const halfW = w * scale * 0.5 + SCISSOR_PAD;
    const halfH = h * scale * 0.5 + SCISSOR_PAD;
    const sx1 = Math.max(0, Math.floor((x - halfW) * dpr));
    const sy1 = Math.max(0, Math.floor((vh - (y + halfH)) * dpr));
    const sx2 = Math.min(canvas.width, Math.ceil((x + halfW) * dpr));
    const sy2 = Math.min(canvas.height, Math.ceil((vh - (y - halfH)) * dpr));
    const sw = Math.max(0, sx2 - sx1);
    const sh = Math.max(0, sy2 - sy1);

    const contentAlpha = smoothstepJS(0.15, 0.68, anim);
    inst._syncDOM(scale, contentAlpha);

    if (sw > 0 && sh > 0) {
      gl.uniform2f(locs.center, x, y);
      gl.uniform2f(locs.size, w, h);
      gl.uniform1f(locs.anim, anim);
      gl.uniform1f(locs.scale, scale);
      gl.uniform1f(locs.hasPointer, inst._pointer ? 1 : 0);
      gl.scissor(sx1, sy1, sw, sh);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }

  gl.disable(gl.SCISSOR_TEST);
}

function resolveDimensions(props, curW, curH) {
  let w = curW;
  let h = curH;
  if (props.size !== undefined) {
    if (typeof props.size === "number") {
      const ratio = props.size / DEFAULT_HEIGHT;
      w = DEFAULT_WIDTH * ratio;
      h = props.size;
    } else if (Array.isArray(props.size)) {
      if (typeof props.size[0] === "number") w = props.size[0];
      if (typeof props.size[1] === "number") h = props.size[1];
    } else if (props.size && typeof props.size === "object") {
      if (typeof props.size.width === "number") w = props.size.width;
      else if (typeof props.size.w === "number") w = props.size.w;
      if (typeof props.size.height === "number") h = props.size.height;
      else if (typeof props.size.h === "number") h = props.size.h;
    }
  }
  if (typeof props.width === "number") w = props.width;
  if (typeof props.height === "number") h = props.height;
  return { width: Math.max(16, w), height: Math.max(16, h) };
}

function applyIcon(badgeEl, icon, maskId) {
  if (icon === null || icon === false || icon === "") {
    badgeEl.style.display = "none";
    badgeEl.innerHTML = "";
    return;
  }

  badgeEl.style.display = "";
  badgeEl.innerHTML = "";

  if (icon === undefined) {
    badgeEl.innerHTML = defaultIconSVG(maskId);
    return;
  }

  if (icon instanceof Node) {
    badgeEl.appendChild(icon);
    return;
  }

  if (typeof icon === "string") {
    const trimmed = icon.trim();
    if (
      !trimmed.startsWith("<") &&
      (/^(https?:|data:image\/|\.{0,2}\/)/i.test(trimmed) || /\.(png|jpe?g|webp|svg|gif)(\?.*)?$/i.test(trimmed))
    ) {
      const img = document.createElement("img");
      img.src = trimmed;
      img.alt = "";
      badgeEl.appendChild(img);
    } else {
      badgeEl.innerHTML = trimmed;
    }
  }
}

export function createPill(options = {}) {
  injectStyles();
  const id = nextInstanceId++;
  const maskId = `lg-pill-slash-${id}`;

  const r = initRenderer(options.canvas);
  if (options.background !== undefined) {
    setPillBackground(options.background);
  }

  const container = options.container || document.body;
  let element = options.element || null;
  let badgeEl;
  let textEl;
  let titleEl;
  let statusEl;

  if (element) {
    element.classList.add("lg-pill-content");
    badgeEl = element.querySelector(".airdrop-badge, .lg-pill-badge");
    textEl = element.querySelector(".airdrop-text, .lg-pill-text");
    titleEl = element.querySelector(".airdrop-title, .lg-pill-title");
    statusEl = element.querySelector(".airdrop-status, .lg-pill-status");
  } else {
    element = document.createElement("div");
    element.className = "lg-pill-content";

    badgeEl = document.createElement("div");
    badgeEl.className = "lg-pill-badge";

    textEl = document.createElement("div");
    textEl.className = "lg-pill-text";

    titleEl = document.createElement("span");
    titleEl.className = "lg-pill-title";

    statusEl = document.createElement("span");
    statusEl.className = "lg-pill-status";

    textEl.appendChild(titleEl);
    textEl.appendChild(statusEl);
    element.appendChild(badgeEl);
    element.appendChild(textEl);
    container.appendChild(element);
  }

  let dims = resolveDimensions(options, DEFAULT_WIDTH, DEFAULT_HEIGHT);
  let storageKey = options.storageKey || null;
  let draggable = options.draggable !== false;
  let onClick = typeof options.onClick === "function" ? options.onClick : null;
  let iconCleared = options.icon === null || options.icon === false || options.icon === "";
  let title = "AirDrop";
  let status = "Off";

  function loadInitialPos() {
    if (typeof options.x === "number" || typeof options.y === "number") {
      return {
        x: typeof options.x === "number" ? options.x : Math.max(dims.width * 0.5 + 16, window.innerWidth - 460),
        y: typeof options.y === "number" ? options.y : 165,
      };
    }
    if (storageKey) {
      try {
        const saved = localStorage.getItem(storageKey);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (typeof parsed.x === "number" && typeof parsed.y === "number") {
            return { x: parsed.x, y: parsed.y };
          }
        }
      } catch (_) { }
    }
    return {
      x: Math.max(dims.width * 0.5 + 16, window.innerWidth - 460),
      y: 165,
    };
  }

  function savePos(pos) {
    if (!storageKey) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify({ x: pos.x, y: pos.y }));
    } catch (_) { }
  }

  const state = {
    _width: dims.width,
    _height: dims.height,
    _pos: loadInitialPos(),
    _animProgress: typeof options.initialAnim === "number" ? options.initialAnim : 1,
    _animFrameId: null,
    _pulseScale: 1,
    _pulseFrameId: null,
    _visible: options.visible !== false,
    _pointer: Boolean(options.pointer),
    _clamp() {
      const halfW = this._width * 0.5;
      const halfH = this._height * 0.5;
      this._pos.x = Math.min(Math.max(this._pos.x, halfW), Math.max(halfW, window.innerWidth - halfW));
      this._pos.y = Math.min(Math.max(this._pos.y, halfH), Math.max(halfH, window.innerHeight - halfH));
    },
    _syncDOM(scale, contentAlpha) {
      element.style.left = `${this._pos.x}px`;
      element.style.top = `${this._pos.y}px`;
      element.style.width = `${this._width}px`;
      element.style.height = `${this._height}px`;
      element.style.opacity = String(contentAlpha);
      element.style.transform = `translate(-50%, -50%) scale(${scale})`;
      element.style.display = this._visible ? "flex" : "none";
    },
  };

  state._clamp();

  function applyLayoutScale() {
    const s = state._height / DEFAULT_HEIGHT;
    element.style.padding = `0 ${12 * s}px`;
    element.style.gap = `${10 * s}px`;
    if (badgeEl) {
      badgeEl.style.width = `${42 * s}px`;
      badgeEl.style.height = `${42 * s}px`;
    }
  }

  function applyText() {
    if (!titleEl && !statusEl) return;
    const hasTitle = title !== null && title !== undefined && title !== "";
    const hasStatus = status !== null && status !== undefined && status !== "";
    const hasBadge = Boolean(badgeEl && badgeEl.style.display !== "none");

    if (titleEl) {
      titleEl.textContent = hasTitle ? String(title) : "";
      titleEl.style.display = hasTitle ? "" : "none";
    }
    if (statusEl) {
      statusEl.textContent = hasStatus ? String(status) : "";
      statusEl.style.display = hasStatus ? "" : "none";
    }
    if (textEl) {
      textEl.style.display = hasTitle || hasStatus ? "flex" : "none";
      textEl.style.alignItems = hasBadge ? "" : "center";
      textEl.style.textAlign = hasBadge ? "" : "center";
    }
    element.style.justifyContent = (!hasTitle && !hasStatus) || !hasBadge ? "center" : "";
  }

  function update(props = {}) {
    if (props.size !== undefined || props.width !== undefined || props.height !== undefined) {
      const nextDims = resolveDimensions(props, state._width, state._height);
      state._width = nextDims.width;
      state._height = nextDims.height;
    }

    if (typeof props.x === "number") state._pos.x = props.x;
    if (typeof props.y === "number") state._pos.y = props.y;
    state._clamp();

    if (props.text !== undefined) {
      if (props.text === null) {
        title = "";
        status = "";
      } else if (typeof props.text === "string") {
        title = props.text;
        if (props.status === undefined) status = "";
      } else if (typeof props.text === "object") {
        if (props.text.title !== undefined) title = props.text.title;
        else if (props.text.label !== undefined) title = props.text.label;
        if (props.text.status !== undefined) status = props.text.status;
        else if (props.text.sub !== undefined) status = props.text.sub;
      }
    }
    if (props.title !== undefined) title = props.title;
    if (props.status !== undefined) status = props.status;

    if (badgeEl) {
      if (props.icon !== undefined) {
        iconCleared = props.icon === null || props.icon === false || props.icon === "";
        applyIcon(badgeEl, props.icon, maskId);
      } else if (!badgeEl.hasChildNodes() && !iconCleared) {
        applyIcon(badgeEl, undefined, maskId);
      }
    }

    if (props.draggable !== undefined) draggable = Boolean(props.draggable);
    if (props.onClick !== undefined) onClick = typeof props.onClick === "function" ? props.onClick : null;
    if (props.visible !== undefined) state._visible = Boolean(props.visible);
    if (props.storageKey !== undefined) storageKey = props.storageKey || null;
    if (props.background !== undefined) setPillBackground(props.background);

    element.style.cursor = draggable ? "grab" : onClick ? "pointer" : "default";
    applyLayoutScale();
    applyText();
    renderAll();
    return api;
  }

  function play() {
    if (state._animFrameId !== null) {
      cancelAnimationFrame(state._animFrameId);
    }
    state._animProgress = 0;
    const start = performance.now();

    function tick(now) {
      state._animProgress = Math.min((now - start) / ANIM_DURATION, 1);
      renderAll();
      if (state._animProgress < 1) {
        state._animFrameId = requestAnimationFrame(tick);
      } else {
        state._animFrameId = null;
      }
    }

    state._animFrameId = requestAnimationFrame(tick);
  }

  function animatePulse(targetFn, duration) {
    if (state._pulseFrameId !== null) {
      cancelAnimationFrame(state._pulseFrameId);
    }
    const start = performance.now();
    function tick(now) {
      const t = Math.min((now - start) / duration, 1);
      state._pulseScale = targetFn(t);
      renderAll();
      if (t < 1) {
        state._pulseFrameId = requestAnimationFrame(tick);
      } else {
        state._pulseFrameId = null;
      }
    }
    state._pulseFrameId = requestAnimationFrame(tick);
  }

  function pulse() {
    const startScale = state._pulseScale;
    animatePulse((t) => {
      if (t >= 1) return 1;
      if (startScale < 0.995) {
        return 1 + (startScale - 1) * Math.exp(-7 * t) * Math.cos(9 * t);
      }
      return 1 - 0.13 * Math.exp(-4.2 * t) * Math.sin(t * Math.PI * 2.2) * (1 - t);
    }, 380);
  }

  let isDragging = false;
  let dragOffsetX = 0;
  let dragOffsetY = 0;
  let downX = 0;
  let downY = 0;
  let moved = false;

  function onPointerDown(e) {
    if (!draggable && !onClick) return;
    isDragging = true;
    moved = false;
    downX = e.clientX;
    downY = e.clientY;
    dragOffsetX = e.clientX - state._pos.x;
    dragOffsetY = e.clientY - state._pos.y;
    element.setPointerCapture(e.pointerId);
    if (draggable) element.style.cursor = "grabbing";
    const fromScale = state._pulseScale;
    animatePulse((t) => fromScale + (0.945 - fromScale) * smoothstepJS(0, 1, t), 110);
  }

  function onPointerMove(e) {
    if (!isDragging || !draggable) return;
    if (!moved && Math.hypot(e.clientX - downX, e.clientY - downY) > 4) {
      moved = true;
    }
    state._pos.x = e.clientX - dragOffsetX;
    state._pos.y = e.clientY - dragOffsetY;
    state._clamp();
    renderAll();
  }

  function onPointerUp(e) {
    if (!isDragging) return;
    isDragging = false;
    if (draggable) {
      savePos(state._pos);
      element.style.cursor = "grab";
    }
    pulse();
    if (!moved && onClick && e.type === "pointerup") {
      onClick(e, api);
    }
  }

  element.addEventListener("pointerdown", onPointerDown);
  element.addEventListener("pointermove", onPointerMove);
  element.addEventListener("pointerup", onPointerUp);
  element.addEventListener("pointercancel", onPointerUp);

  function destroy() {
    if (state._animFrameId !== null) {
      cancelAnimationFrame(state._animFrameId);
    }
    if (state._pulseFrameId !== null) {
      cancelAnimationFrame(state._pulseFrameId);
    }
    element.removeEventListener("pointerdown", onPointerDown);
    element.removeEventListener("pointermove", onPointerMove);
    element.removeEventListener("pointerup", onPointerUp);
    element.removeEventListener("pointercancel", onPointerUp);
    instances.delete(state);
    if (!options.element && element.parentNode) {
      element.parentNode.removeChild(element);
    }
    renderAll();
  }

  const api = {
    element,
    update,
    play,
    pulse,
    destroy,
    getPosition() {
      return { x: state._pos.x, y: state._pos.y };
    },
    setPosition(x, y) {
      return update({ x, y });
    },
  };

  instances.add(state);

  // Initialize badge, text, size, and render
  if (badgeEl && options.icon === undefined && !options.element) {
    applyIcon(badgeEl, undefined, maskId);
  } else if (badgeEl && options.icon === undefined && options.element) {
    // Keep existing DOM SVG when mounted on pill.html's #pill-content
  }
  update({
    title: options.title,
    status: options.status,
    text: options.text,
    icon: options.icon,
    size: options.size,
    width: options.width,
    height: options.height,
    draggable,
    onClick,
    visible: options.visible,
  });

  if (r && r.hasBgTex) {
    renderAll();
  }

  return api;
}

export default createPill;
