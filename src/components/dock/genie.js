const genieVert = `
  attribute vec2 a_pos;
  void main() {
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

const genieFrag = `
  precision highp float;

  uniform vec2 u_res;
  uniform float u_dpr;
  uniform vec4 u_winRect;    // x1, y1, x2, y2 in CSS px
  uniform vec4 u_targetRect; // x1, y1, x2, y2 in CSS px
  uniform float u_progress;  // 0 = full window, 1 = minimized in dock
  uniform sampler2D u_winTex;

  float easeInOut(float t) {
    return t < 0.5 ? 2.0 * t * t : 1.0 - pow(-2.0 * t + 2.0, 2.0) * 0.5;
  }

  void main() {
    vec2 fragCSS = vec2(gl_FragCoord.x / u_dpr, (u_res.y - gl_FragCoord.y) / u_dpr);

    float p = clamp(u_progress, 0.0, 1.0);
    float pPull = easeInOut(clamp(p / 0.46, 0.0, 1.0));
    float pCurve = easeInOut(clamp(p / 0.44, 0.0, 1.0));
    float pSlide = easeInOut(clamp((p - 0.24) / 0.76, 0.0, 1.0));

    float curTop = mix(u_winRect.y, u_targetRect.y, pSlide);
    float curBot = mix(u_winRect.w, u_targetRect.w, pPull);

    if (fragCSS.y < curTop - 1.5 || fragCSS.y > curBot + 1.5) {
      discard;
    }

    // Fixed screen-space S-curve funnel from initial window top to dock target top
    float yf = clamp((fragCSS.y - u_winRect.y) / max(u_targetRect.y - u_winRect.y, 1.0), 0.0, 1.0);
    float s1 = smoothstep(0.0, 1.0, yf);
    float sCurve = smoothstep(0.0, 1.0, s1); // double-smoothstep for pronounced macOS S-bend
    float squeeze = sCurve * pCurve;

    float curLeft = mix(u_winRect.x, u_targetRect.x, squeeze);
    float curRight = mix(u_winRect.z, u_targetRect.z, squeeze);

    float u = (fragCSS.x - curLeft) / max(curRight - curLeft, 1.0);
    float v = (fragCSS.y - curTop) / max(curBot - curTop, 1.0);

    float edgeX = smoothstep(0.0, 0.008, u) * (1.0 - smoothstep(0.992, 1.0, u));
    float edgeY = smoothstep(0.0, 0.008, v) * (1.0 - smoothstep(0.992, 1.0, v));
    float mask = edgeX * edgeY;
    if (mask <= 0.001) discard;

    vec4 tex = texture2D(u_winTex, clamp(vec2(u, v), 0.0, 1.0));
    gl_FragColor = vec4(tex.rgb, tex.a * mask);
  }
`;

export function createGenieAnimator() {
  let canvas = null;
  let gl = null;
  let prog = null;
  let locs = null;
  let tex = null;
  let rafId = null;

  function ensureGL() {
    if (gl) return true;

    canvas = document.createElement("canvas");
    canvas.setAttribute("data-lg-backdrop-ignore", "");
    canvas.style.cssText =
      "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:20;display:none;";
    document.body.appendChild(canvas);

    gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: false });
    if (!gl) return false;

    function compile(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    }

    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, genieVert));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, genieFrag));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, "a_pos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    locs = {
      res: gl.getUniformLocation(prog, "u_res"),
      dpr: gl.getUniformLocation(prog, "u_dpr"),
      winRect: gl.getUniformLocation(prog, "u_winRect"),
      targetRect: gl.getUniformLocation(prog, "u_targetRect"),
      progress: gl.getUniformLocation(prog, "u_progress"),
      winTex: gl.getUniformLocation(prog, "u_winTex"),
    };

    tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    return true;
  }

  function renderWindowCanvas(winRect) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(winRect.width * dpr));
    const h = Math.max(1, Math.round(winRect.height * dpr));
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    ctx.scale(dpr, dpr);

    const rw = winRect.width;
    const rh = winRect.height;
    const radius = 14;

    // Rounded dark window body
    ctx.beginPath();
    ctx.roundRect(0, 0, rw, rh, radius);
    ctx.fillStyle = "#0b0c0e";
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.stroke();

    // Titlebar subtle divider
    ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
    ctx.fillRect(0, 36, rw, 1);

    // Traffic lights
    const lights = [
      { x: 20, color: "#ff5f57" },
      { x: 40, color: "#febc2e" },
      { x: 60, color: "#28c840" },
    ];
    for (const l of lights) {
      ctx.beginPath();
      ctx.arc(l.x, 18, 6, 0, Math.PI * 2);
      ctx.fillStyle = l.color;
      ctx.fill();
    }

    return c;
  }

  function animate({ winRect, getTargetRect, from, to, duration = 460, snapshotCanvas, onComplete }) {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }

    if (!ensureGL()) {
      if (onComplete) onComplete();
      return;
    }

    const snap = snapshotCanvas || renderWindowCanvas(winRect);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, snap);

    canvas.style.display = "block";
    const start = performance.now();

    function frame(now) {
      const t = Math.min((now - start) / duration, 1);
      const progress = from + (to - from) * t;
      const target = getTargetRect();

      const dpr = window.devicePixelRatio || 1;
      const cw = Math.floor(window.innerWidth * dpr);
      const ch = Math.floor(window.innerHeight * dpr);
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      gl.useProgram(prog);
      gl.uniform2f(locs.res, canvas.width, canvas.height);
      gl.uniform1f(locs.dpr, dpr);
      gl.uniform4f(locs.winRect, winRect.left, winRect.top, winRect.right, winRect.bottom);
      gl.uniform4f(locs.targetRect, target.left, target.top, target.right, target.bottom);
      gl.uniform1f(locs.progress, progress);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(locs.winTex, 0);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      if (t < 1) {
        rafId = requestAnimationFrame(frame);
      } else {
        rafId = null;
        if (onComplete) onComplete();
        rafId = requestAnimationFrame(() => {
          rafId = null;
          canvas.style.display = "none";
        });
      }
    }

    frame(start);
  }

  return { animate, renderWindowCanvas };
}
