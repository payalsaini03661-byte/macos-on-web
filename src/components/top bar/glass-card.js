import { createSeparableBlur } from './webgl-blur.js';

const DEFAULT_WIDTH = 280;
const DEFAULT_HEIGHT = 204;
const DEFAULT_RADIUS = 20;
const ANIM_DURATION = 220;
const EXIT_DURATION = 160;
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
  uniform float u_radius;
  uniform float u_anim;
  uniform float u_scale;
  uniform sampler2D u_bgTex;
  uniform sampler2D u_bgBlurTex;
  uniform vec2 u_texSize;
  uniform vec2 u_viewportCSS;
  uniform float u_hasTex;
  uniform float u_tintStrength;
  uniform float u_darkCard;
  uniform float u_borderBoost;
  uniform float u_glowBoost;
  uniform float u_blurMix;
  
  float rawShape(vec2 p, vec2 halfBox, float r) {
    if (halfBox.y < 0.01) {
      float x = abs(p.x) - halfBox.x;
      float k = 14.0 * smoothstep(0.0, 12.0, halfBox.x);
      float qx = 0.5 * (x + sqrt(x * x + k * k));
      return length(vec2(qx, p.y)) - r;
    }
    vec2 d = abs(p) - halfBox;
    return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
  }

  vec2 shapeGrad(vec2 p, vec2 halfBox, float r) {
    float e = 0.05;
    return vec2(
      rawShape(p + vec2(e, 0.0), halfBox, r) - rawShape(p - vec2(e, 0.0), halfBox, r),
      rawShape(p + vec2(0.0, e), halfBox, r) - rawShape(p - vec2(0.0, e), halfBox, r)
    ) / (2.0 * e);
  }

  float shapeSDF(vec2 p, vec2 halfBox, float r) {
    float f = rawShape(p, halfBox, r);
    vec2 grad = shapeGrad(p, halfBox, r);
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

  // Smooth pre-blurred 2-pass Gaussian backdrop lookup
  vec3 sampleBgBlurred(vec2 cssPos, float sigma) {
    if (u_hasTex < 0.5) return vec3(0.50196);
    float scale = max(u_viewportCSS.x / u_texSize.x, u_viewportCSS.y / u_texSize.y);
    vec2 renderedSize = u_texSize * scale;
    vec2 uv = (cssPos - (u_viewportCSS - renderedSize) * 0.5) / renderedSize;
    return texture2D(u_bgBlurTex, clamp(uv, 0.0, 1.0)).rgb;
  }

  void main() {
    vec2 fragCSS = vec2(gl_FragCoord.x / u_dpr, (u_resolution.y - gl_FragCoord.y) / u_dpr);
    vec2 p = fragCSS - u_center;
    p.y = -p.y;

    float rimAppear = smoothstep(0.0, 0.25, u_anim);
    float bodyAppear = smoothstep(0.0, 0.42, u_anim);
    float lensForm = smoothstep(0.0, 0.35, u_anim);

    vec2 size = u_size * u_scale;
    float r = clamp(u_radius * u_scale, 1.0, min(size.x, size.y) * 0.5);
    vec2 halfBox = max(size * 0.5 - r, vec2(0.0));
    float halfStraight = halfBox.x;

    float dist = shapeSDF(p, halfBox, r);
    float aa = 1.0 / u_dpr;

    // 1. Subtle, Tight Shadow Layer (underneath pill)
    float shadowDist = shapeSDF(p + vec2(0.0, 3.0), halfBox, r);
    float shadow = exp(-max(shadowDist, 0.0) * 0.16) * 0.10;
    float outsideMask = smoothstep(-aa * 0.5, aa * 0.5, dist);

    // 2. Tight 3D Lens Normal for Crisp Glass Rim
    vec2 grad = shapeGrad(p, halfBox, r);
    float gLen = length(grad);
    vec2 n2d = gLen > 1e-4 ? grad / gLen : vec2(0.0, 1.0);

    float bevelWidth = 6.0;
    float edge = clamp(1.0 + dist / bevelWidth, 0.0, 1.0);
    float slope = pow(edge, 2.2) * 0.85 * lensForm;
    vec3 N = normalize(vec3(n2d * slope, sqrt(max(1.0 - slope * slope, 0.0))));
    vec3 V = vec3(0.0, 0.0, 1.0);

    // 3. Real Backdrop Blur + Snell's Law Curved-Rim Refraction
    vec3 bgBlurred = mix(sampleBgTex(fragCSS), sampleBgBlurred(fragCSS, 3.6), u_blurMix);

    // Outward normal in CSS coordinates (p.y was negated)
    vec2 n2dCSS = vec2(n2d.x, -n2d.y);
    float rimBevel = 16.0;
    float rimLinear = clamp(1.0 + dist / rimBevel, 0.0, 1.0);
    float rimSmooth = smoothstep(0.0, 1.0, rimLinear);
    float rimSlope = rimSmooth * 0.92 * lensForm;
    vec3 N_rim = normalize(vec3(n2dCSS * rimSlope, sqrt(max(1.0 - rimSlope * rimSlope, 0.0))));

    vec3 rayR = refract(-V, N_rim, 1.0 / 1.43);
    vec3 rayG = refract(-V, N_rim, 1.0 / 1.45);
    vec3 rayB = refract(-V, N_rim, 1.0 / 1.47);

    float glassThickness = 38.0;
    vec2 offR = (rayR.xy / max(abs(rayR.z), 0.35)) * glassThickness;
    vec2 offG = (rayG.xy / max(abs(rayG.z), 0.35)) * glassThickness;
    vec2 offB = (rayB.xy / max(abs(rayB.z), 0.35)) * glassThickness;

    vec3 bgRefracted = vec3(
      mix(sampleBgTex(fragCSS + offR).r, sampleBgBlurred(fragCSS + offR, 2.4).r, u_blurMix),
      mix(sampleBgTex(fragCSS + offG).g, sampleBgBlurred(fragCSS + offG, 2.4).g, u_blurMix),
      mix(sampleBgTex(fragCSS + offB).b, sampleBgBlurred(fragCSS + offB, 2.4).b, u_blurMix)
    );

    // 4. Unified Glass Shading (adaptive tint derived from underneath color)
    float fresnel = 0.04 + 0.96 * pow(max(1.0 - max(dot(N, V), 0.0), 1e-4), 4.0);
    vec3 bgSample = mix(bgBlurred, bgRefracted, rimSmooth * rimSmooth);
    float sampleLuma = dot(bgSample, vec3(0.2126, 0.7152, 0.0722));
    vec3 adaptiveTint = clamp(bgSample + vec3(0.16) + (bgSample - vec3(sampleLuma)) * 0.22, 0.0, 1.0);

    float adaptiveAmt = (1.0 - smoothstep(0.0, 0.72, sampleLuma)) * 0.72 * u_tintStrength;
    vec3 liftedGlass = mix(bgSample, adaptiveTint, adaptiveAmt);
    float lightLift = 0.055 * (1.0 - smoothstep(0.55, 0.98, sampleLuma));
    float rimSheen = fresnel * 0.30 * rimSmooth;
    vec3 tintedGlass = clamp(liftedGlass * (1.0 + lightLift + rimSheen), 0.0, 1.0);
    if (u_darkCard > 0.5) {
      float vGrad = clamp((p.y + size.y * 0.5) / max(size.y, 1.0), 0.0, 1.0);
      tintedGlass = mix(vec3(0.055, 0.055, 0.063), vec3(0.131, 0.131, 0.144), vGrad);
    }
    float bodyMask = 1.0 - smoothstep(-aa * 0.5, aa * 0.5, dist);
    float glassAlpha = bodyMask * bodyAppear;

    // 5. Top & Bottom White Border (inner layer of double border, ~20% gap in middle)
    float yNorm = clamp(abs(p.y) / (size.y * 0.5), 0.0, 1.0);
    float whiteStart = mix(0.085, 0.36, step(0.5, u_darkCard));
    float whiteArc = smoothstep(whiteStart, 0.995, yNorm);
    float thicknessArc = smoothstep(whiteStart, mix(0.60, 0.76, step(0.5, u_darkCard)), yNorm);
    float tipFade = smoothstep(whiteStart, whiteStart + 0.135, yNorm);
    float borderWidth = mix(0.441, 0.819, pow(thicknessArc, 1.4)) * tipFade;
    float whiteOuter = 1.0 - smoothstep(-0.55 - aa * 0.5, -0.55 + aa * 0.5, dist);
    float whiteInner = smoothstep(-0.55 - borderWidth - aa * 0.5, -0.55 - borderWidth + aa * 0.5, dist);
    float focusSpan = max(halfStraight, r * 0.6);
    float centerFocus = exp(-(p.x * p.x) / (2.0 * pow(focusSpan * 0.95, 2.0)));
    float pureWhiteFactor = centerFocus * pow(whiteArc, 1.3);

    // Dynamic border color & opacity driven by the pixel & inner glass color
    vec3 bgRimSample = mix(mix(sampleBgTex(fragCSS), bgRefracted, 0.45), tintedGlass, 0.35);
    float bgLuma = dot(bgRimSample, vec3(0.2126, 0.7152, 0.0722));
    float maxC = max(bgRimSample.r, max(bgRimSample.g, bgRimSample.b));
    float minC = min(bgRimSample.r, min(bgRimSample.g, bgRimSample.b));
    float bgSat = maxC - minC;

    float darkSoften = 0.28 * (1.0 - smoothstep(0.0, 0.25, bgLuma));
    float brightFade = 0.52 * smoothstep(0.65, 1.0, bgLuma);
    float dynamicVis = clamp(0.95 - darkSoften - brightFade + 0.08 * bgSat, 0.40, 1.0);
    float borderOpacity = mix(0.22, 0.44, pureWhiteFactor) * dynamicVis * mix(0.65, 1.0, tipFade);
    float borderAlpha = whiteOuter * whiteInner * borderOpacity * rimAppear * u_borderBoost;

    vec3 hueBoosted = clamp(bgRimSample + (bgRimSample - vec3(bgLuma)) * 0.18, 0.0, 1.0);
    vec3 borderColor = hueBoosted + (vec3(0.76) - hueBoosted) * mix(0.40, 0.60, pureWhiteFactor);

    // Luminous inner glow: adaptive color matching borderColor, smooth Gaussian falloff into corners
    float sigma = max(halfStraight, r * 0.6) * 0.85;
    float centerMask = exp(-(p.x * p.x) / (2.0 * sigma * sigma)) * smoothstep(0.25, 0.95, yNorm);
    float innerDist = min(dist, 0.0);
    float tightFeather = exp(innerDist * 0.45) * 0.154;
    float softWash = exp(innerDist * 0.14) * 0.112;
    float rimGlow = (tightFeather + softWash) * bodyMask * centerMask * dynamicVis * bodyAppear * 0.35 * u_glowBoost;

    // 6. Outer Black Arc (outer layer of double border: strongest at left/right center,
    //    starts tapering smoothly far before the top/bottom center while staying visible behind white)
    float blackTaper = 1.0 - smoothstep(0.15, 0.98, yNorm);
    float blackWidth = mix(0.6375, 0.9775, pow(blackTaper, 1.1));
    float blackOuter = 1.0 - smoothstep(blackWidth - 0.25 - aa * 0.5, blackWidth - 0.25 + aa * 0.5, dist);
    float blackInner = smoothstep(-0.25 - aa * 0.5, -0.25 + aa * 0.5, dist);
    float blackOpacity = mix(0.10, 0.22, blackTaper) * (1.0 - u_darkCard);
    float blackBorderAlpha = blackOuter * blackInner * blackOpacity * rimAppear;

    // Composite: shadow outside, tinted glass inside, subtle dark hairline + crisp white specular
    vec4 color = vec4(0.0, 0.0, 0.0, shadow * outsideMask * rimAppear);
    color.rgb = mix(color.rgb, tintedGlass, glassAlpha);
    color.a = max(color.a, glassAlpha);

    color.rgb = mix(color.rgb, borderColor, rimGlow);
    color.a = max(color.a, rimGlow);

    color.rgb = mix(color.rgb, vec3(0.0), blackBorderAlpha);
    color.a = max(color.a, blackBorderAlpha);

    color.rgb = mix(color.rgb, borderColor, borderAlpha);
    color.a = max(color.a, borderAlpha);

    gl_FragColor = color;
  }
`;

let nextInstanceId = 1;
const instancesByLayer = {
  desktop: new Set(),
  overlay: new Set(),
};
const renderers = {
  desktop: null,
  overlay: null,
};
let bgSource = null;
let stylesInjected = false;
let resizeBound = false;

function injectStyles() {
  if (stylesInjected) return;
  stylesInjected = true;
  if (document.getElementById("lg-card-styles")) return;

  const style = document.createElement("style");
  style.id = "lg-card-styles";
  style.textContent = `
    .lg-card-canvas {
      display: block;
      position: fixed;
      inset: 0;
      width: 100%;
      height: 100%;
      z-index: 1;
      pointer-events: none;
      touch-action: none;
    }

    .lg-glass-card {
      position: fixed;
      top: 0;
      left: 0;
      width: ${DEFAULT_WIDTH}px;
      height: ${DEFAULT_HEIGHT}px;
      transform: translate(-50%, -50%);
      z-index: 2;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 0;
      border-radius: 50%;
      pointer-events: auto;
      cursor: grab;
      touch-action: none;
      user-select: none;
      box-sizing: border-box;
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif;
    }

    .lg-glass-card * {
      box-sizing: border-box;
    }

    .lg-card-badge {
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

    .lg-card-badge > svg,
    .lg-card-badge > img {
      width: 57.14%;
      height: 57.14%;
      display: block;
      object-fit: contain;
    }

    .lg-card-text {
      display: none;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      line-height: 1.15;
      max-width: 85%;
    }

    .lg-card-title {
      color: rgba(255, 255, 255, 0.94);
      font-size: 13.5px;
      font-weight: 600;
      letter-spacing: -0.01em;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 100%;
    }

    .lg-card-status {
      color: rgba(255, 255, 255, 0.80);
      font-size: 11.5px;
      font-weight: 400;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 100%;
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

function initRenderer(preferredCanvas, layer = "overlay") {
  const key = layer === "desktop" ? "desktop" : "overlay";
  if (renderers[key]) return renderers[key];

  let canvas = preferredCanvas || null;
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.className = "lg-card-canvas";
    canvas.style.zIndex = key === "desktop" ? "1" : "20";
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

  const blurPipeline = createSeparableBlur(gl, buffer, { stepScale: 1.8, passes: 5 });

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  const rObj = {
    canvas,
    gl,
    program,
    buffer,
    posLoc,
    blurPipeline,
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
      radius: gl.getUniformLocation(program, "u_radius"),
      anim: gl.getUniformLocation(program, "u_anim"),
      scale: gl.getUniformLocation(program, "u_scale"),
      bgTex: gl.getUniformLocation(program, "u_bgTex"),
      bgBlurTex: gl.getUniformLocation(program, "u_bgBlurTex"),
      texSize: gl.getUniformLocation(program, "u_texSize"),
      viewportCSS: gl.getUniformLocation(program, "u_viewportCSS"),
      hasTex: gl.getUniformLocation(program, "u_hasTex"),
      tintStrength: gl.getUniformLocation(program, "u_tintStrength"),
      darkCard: gl.getUniformLocation(program, "u_darkCard"),
      borderBoost: gl.getUniformLocation(program, "u_borderBoost"),
      glowBoost: gl.getUniformLocation(program, "u_glowBoost"),
      blurMix: gl.getUniformLocation(program, "u_blurMix"),
    },
  };

  renderers[key] = rObj;

  if (bgSource !== null) {
    applyBackgroundToRenderer(rObj, key, bgSource);
  }

  if (!resizeBound) {
    resizeBound = true;
    window.addEventListener("resize", () => {
      for (const layerSet of Object.values(instancesByLayer)) {
        for (const inst of layerSet) {
          inst._clamp();
        }
      }
      renderAll();
    });
  }

  return rObj;
}

function uploadTextureToRenderer(r, layerKey, source, width, height, shouldRender = true) {
  if (!r) return;
  const { gl, bgTex } = r;
  r.bgTexWidth = width || 1;
  r.bgTexHeight = height || 1;
  r.hasBgTex = 1;
  gl.bindTexture(gl.TEXTURE_2D, bgTex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  r.blurPipeline.runBlur(bgTex, r.bgTexWidth, r.bgTexHeight);
  if (shouldRender) renderLayer(layerKey);
}

function applyBackgroundToRenderer(r, layerKey, source) {
  if (!r) return;
  if (!source) {
    r.liveSource = null;
    r.hasBgTex = 0;
    renderLayer(layerKey);
    return;
  }
  if (typeof source === "string") {
    r.liveSource = null;
    const img = new Image();
    img.onload = () => uploadTextureToRenderer(r, layerKey, img, img.naturalWidth, img.naturalHeight);
    img.src = source;
    return;
  }
  if (source instanceof HTMLImageElement) {
    r.liveSource = null;
    if (source.complete && source.naturalWidth) {
      uploadTextureToRenderer(r, layerKey, source, source.naturalWidth, source.naturalHeight);
    } else {
      source.addEventListener(
        "load",
        () => uploadTextureToRenderer(r, layerKey, source, source.naturalWidth, source.naturalHeight),
        { once: true }
      );
    }
    return;
  }
  if (source instanceof HTMLCanvasElement || source instanceof HTMLVideoElement) {
    r.liveSource = source instanceof HTMLVideoElement ? source : null;
    const w = source.width || source.videoWidth || 0;
    const h = source.height || source.videoHeight || 0;
    if (w > 0 && h > 0) {
      uploadTextureToRenderer(r, layerKey, source, w, h);
    }
    return;
  }
  r.liveSource = null;
  const w = source.width || 1;
  const h = source.height || 1;
  uploadTextureToRenderer(r, layerKey, source, w, h);
}

export function setGlassCardBackground(source) {
  bgSource = source || null;
  for (const [layerKey, r] of Object.entries(renderers)) {
    if (r) applyBackgroundToRenderer(r, layerKey, bgSource);
  }
}

function smoothstepJS(edge0, edge1, x) {
  const t = Math.min(Math.max((x - edge0) / (edge1 - edge0), 0), 1);
  return t * t * (3 - 2 * t);
}

function springOut(t) {
  if (t >= 1) return 1;
  if (t <= 0) return 0;
  return 1 - Math.pow(1 - t, 3.5) * Math.cos(t * 2.2);
}

function renderLayer(layerKey) {
  const r = renderers[layerKey];
  if (!r) return;
  const layerInstances = instancesByLayer[layerKey];
  if (r.liveSource) {
    const lw = r.liveSource.width || r.liveSource.videoWidth || 0;
    const lh = r.liveSource.height || r.liveSource.videoHeight || 0;
    if (lw > 0 && lh > 0) {
      uploadTextureToRenderer(r, layerKey, r.liveSource, lw, lh, false);
    }
  }
  const { canvas, gl, program, buffer, posLoc, blurPipeline, locs, bgTex, bgTexWidth, bgTexHeight, hasBgTex } = r;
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

  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

  gl.uniform2f(locs.res, canvas.width, canvas.height);
  gl.uniform1f(locs.dpr, dpr);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, bgTex);
  gl.uniform1i(locs.bgTex, 0);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, blurPipeline.blurTex);
  gl.uniform1i(locs.bgBlurTex, 1);
  gl.uniform2f(locs.texSize, bgTexWidth, bgTexHeight);
  gl.uniform2f(locs.viewportCSS, vw, vh);
  gl.uniform1f(locs.hasTex, hasBgTex);

  gl.enable(gl.SCISSOR_TEST);

  for (const inst of layerInstances) {
    if (!inst._visible) continue;

    const anim = inst._animProgress;
    const baseScale = anim >= 1
      ? 1
      : inst._reverseZoom
        ? 1.08 - 0.08 * (1 - Math.pow(1 - anim, 2.2))
        : 0.86 + 0.14 * springOut(anim);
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

    const contentAlpha = inst._reverseZoom ? anim : smoothstepJS(0.0, 0.35, anim);
    inst._syncDOM(scale, contentAlpha);

    if (sw > 0 && sh > 0) {
      gl.uniform2f(locs.center, x, y);
      gl.uniform2f(locs.size, w, h);
      gl.uniform1f(locs.radius, inst._radius);
      gl.uniform1f(locs.anim, anim);
      gl.uniform1f(locs.scale, scale);
      gl.uniform1f(locs.tintStrength, inst._tintStrength);
      gl.uniform1f(locs.darkCard, inst._darkCard);
      gl.uniform1f(locs.borderBoost, inst._borderBoost);
      gl.uniform1f(locs.glowBoost, inst._glowBoost);
      gl.uniform1f(locs.blurMix, inst._blurMix);
      gl.scissor(sx1, sy1, sw, sh);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }

  gl.disable(gl.SCISSOR_TEST);
}

function renderAll() {
  renderLayer("desktop");
  renderLayer("overlay");
}

function resolveDimensions(props, curW, curH) {
  let w = curW;
  let h = curH;
  if (props.size !== undefined) {
    if (typeof props.size === "number") {
      w = props.size;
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

  badgeEl.style.display = "flex";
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

export function createGlassCard(options = {}) {
  injectStyles();
  const id = nextInstanceId++;
  const maskId = `lg-card-slash-${id}`;
  const layerKey = options.layer === "desktop" ? "desktop" : "overlay";

  const r = initRenderer(options.canvas, layerKey);
  if (options.background !== undefined) {
    setGlassCardBackground(options.background);
  }

  const container = options.container || document.body;
  let element = options.element || null;
  let badgeEl;
  let textEl;
  let titleEl;
  let statusEl;

  if (element) {
    element.classList.add("lg-glass-card");
    badgeEl = element.querySelector(".airdrop-badge, .lg-card-badge");
    textEl = element.querySelector(".airdrop-text, .lg-card-text");
    titleEl = element.querySelector(".airdrop-title, .lg-card-title");
    statusEl = element.querySelector(".airdrop-status, .lg-card-status");
  } else {
    element = document.createElement("div");
    element.className = "lg-glass-card";
    element.style.zIndex = layerKey === "desktop" ? "2" : "21";

    badgeEl = document.createElement("div");
    badgeEl.className = "lg-card-badge";

    textEl = document.createElement("div");
    textEl.className = "lg-card-text";

    titleEl = document.createElement("span");
    titleEl.className = "lg-card-title";

    statusEl = document.createElement("span");
    statusEl.className = "lg-card-status";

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
  let hasCustomIcon = options.icon !== undefined && options.icon !== null && options.icon !== false && options.icon !== "";
  let iconCleared = options.icon === null || options.icon === false || options.icon === "";
  let title = "";
  let status = "";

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

  const initialRadius = typeof options.radius === "number"
    ? options.radius
    : typeof options.borderRadius === "number"
      ? options.borderRadius
      : null;

  const state = {
    _width: dims.width,
    _height: dims.height,
    _customRadius: initialRadius,
    _radius: initialRadius !== null ? initialRadius : dims.height * 0.5,
    _pos: loadInitialPos(),
    _animProgress: typeof options.initialAnim === "number" ? options.initialAnim : 1,
    _animFrameId: null,
    _pulseScale: 1,
    _pulseFrameId: null,
    _visible: options.visible !== false,
    _tintStrength: typeof options.tintStrength === "number" ? options.tintStrength : 1.0,
    _darkCard: options.darkCard ? 1.0 : 0.0,
    _borderBoost: typeof options.borderBoost === "number" ? options.borderBoost : 1.0,
    _glowBoost: typeof options.glowBoost === "number" ? options.glowBoost : 1.0,
    _blurMix: typeof options.blurMix === "number" ? options.blurMix : 1.0,
    _reverseZoom: Boolean(options.reverseZoom),
    _clampEnabled: options.clamp !== false,
    _clamp() {
      if (!this._clampEnabled) return;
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
      element.style.borderRadius = `${this._radius}px`;
      element.style.opacity = String(contentAlpha);
      element.style.transform = `translate(-50%, -50%) scale(${scale})`;
      element.style.filter = this._reverseZoom && this._animProgress < 0.999
        ? `blur(${((1 - this._animProgress) * 10).toFixed(1)}px)`
        : "";
      element.style.display = this._visible ? "flex" : "none";
    },
  };

  state._clamp();

  function applyLayoutScale() {
    const s = Math.min(state._width, state._height) / 66.53;
    if (badgeEl) {
      badgeEl.style.width = `${42 * s}px`;
      badgeEl.style.height = `${42 * s}px`;
    }
  }

  function applyText() {
    if (!textEl) return;
    const hasTitle = title !== null && title !== undefined && title !== "";
    const hasStatus = status !== null && status !== undefined && status !== "";
    const hasAnyText = hasTitle || hasStatus;

    if (titleEl) {
      titleEl.textContent = hasTitle ? String(title) : "";
      titleEl.style.display = hasTitle ? "" : "none";
    }
    if (statusEl) {
      statusEl.textContent = hasStatus ? String(status) : "";
      statusEl.style.display = hasStatus ? "" : "none";
    }
    textEl.style.display = hasAnyText ? "flex" : "none";
  }

  function update(props = {}) {
    if (props.size !== undefined || props.width !== undefined || props.height !== undefined) {
      const nextDims = resolveDimensions(props, state._width, state._height);
      state._width = nextDims.width;
      state._height = nextDims.height;
    }
    if (props.radius !== undefined || props.borderRadius !== undefined) {
      const nextR = props.radius !== undefined ? props.radius : props.borderRadius;
      state._customRadius = typeof nextR === "number" ? nextR : null;
    }
    state._radius = state._customRadius !== null ? state._customRadius : state._height * 0.5;

    if (typeof props.x === "number") state._pos.x = props.x;
    if (typeof props.y === "number") state._pos.y = props.y;
    state._clamp();

    const hadExplicitText =
      props.text !== undefined || props.title !== undefined || props.status !== undefined;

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
        hasCustomIcon = props.icon !== null && props.icon !== false && props.icon !== "";
        iconCleared = !hasCustomIcon;
        applyIcon(badgeEl, props.icon, maskId);
      } else if (hadExplicitText && (title || status) && !options.element && !hasCustomIcon) {
        iconCleared = true;
        applyIcon(badgeEl, null, maskId);
      } else if (!badgeEl.hasChildNodes() && !iconCleared) {
        applyIcon(badgeEl, undefined, maskId);
      }
    }

    if (props.draggable !== undefined) draggable = Boolean(props.draggable);
    if (props.onClick !== undefined) onClick = typeof props.onClick === "function" ? props.onClick : null;
    if (props.visible !== undefined) {
      state._visible = Boolean(props.visible);
      element.style.display = state._visible ? "flex" : "none";
    }
    if (props.storageKey !== undefined) storageKey = props.storageKey || null;
    if (props.background !== undefined) setGlassCardBackground(props.background);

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
    const duration = state._reverseZoom ? 320 : ANIM_DURATION;
    const start = performance.now();

    function tick(now) {
      const t = Math.min((now - start) / duration, 1);
      state._animProgress = state._reverseZoom ? 1 - Math.pow(1 - t, 3) : t;
      renderAll();
      if (t < 1) {
        state._animFrameId = requestAnimationFrame(tick);
      } else {
        state._animProgress = 1;
        state._animFrameId = null;
      }
    }

    state._animFrameId = requestAnimationFrame(tick);
  }

  function close(onDone) {
    if (state._animFrameId !== null) {
      cancelAnimationFrame(state._animFrameId);
    }
    const startAnim = state._animProgress;
    if (!state._visible || startAnim <= 0) {
      state._animProgress = 0;
      state._visible = false;
      element.style.display = "none";
      state._animFrameId = null;
      renderAll();
      if (typeof onDone === "function") onDone();
      return;
    }

    const duration = state._reverseZoom ? 240 : EXIT_DURATION;
    const start = performance.now();

    function tick(now) {
      const t = Math.min((now - start) / duration, 1);
      state._animProgress = startAnim * Math.pow(1 - t, 2.2);
      renderAll();
      if (t < 1) {
        state._animFrameId = requestAnimationFrame(tick);
      } else {
        state._animProgress = 0;
        state._visible = false;
        element.style.display = "none";
        state._animFrameId = null;
        renderAll();
        if (typeof onDone === "function") onDone();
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
    instancesByLayer[layerKey].delete(state);
    if (!options.element && element.parentNode) {
      element.parentNode.removeChild(element);
    }
    renderAll();
  }

  const api = {
    element,
    update,
    play,
    close,
    pulse,
    destroy,
    getPosition() {
      return { x: state._pos.x, y: state._pos.y };
    },
    setPosition(x, y) {
      return update({ x, y });
    },
  };

  instancesByLayer[layerKey].add(state);

  if (badgeEl && options.icon === undefined && !options.element && options.text === undefined && options.title === undefined) {
    applyIcon(badgeEl, undefined, maskId);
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

export default createGlassCard;
