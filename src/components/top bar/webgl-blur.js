const blurVertSource = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

const blurFragSource = `
  precision highp float;
  varying vec2 v_uv;
  uniform sampler2D u_tex;
  uniform vec2 u_dir;

  void main() {
    vec4 sum = vec4(0.0);
    sum += texture2D(u_tex, clamp(v_uv - u_dir * 6.0, 0.0, 1.0)) * 0.011;
    sum += texture2D(u_tex, clamp(v_uv - u_dir * 5.0, 0.0, 1.0)) * 0.024;
    sum += texture2D(u_tex, clamp(v_uv - u_dir * 4.0, 0.0, 1.0)) * 0.046;
    sum += texture2D(u_tex, clamp(v_uv - u_dir * 3.0, 0.0, 1.0)) * 0.077;
    sum += texture2D(u_tex, clamp(v_uv - u_dir * 2.0, 0.0, 1.0)) * 0.114;
    sum += texture2D(u_tex, clamp(v_uv - u_dir * 1.0, 0.0, 1.0)) * 0.146;
    sum += texture2D(u_tex, clamp(v_uv,               0.0, 1.0)) * 0.164;
    sum += texture2D(u_tex, clamp(v_uv + u_dir * 1.0, 0.0, 1.0)) * 0.146;
    sum += texture2D(u_tex, clamp(v_uv + u_dir * 2.0, 0.0, 1.0)) * 0.114;
    sum += texture2D(u_tex, clamp(v_uv + u_dir * 3.0, 0.0, 1.0)) * 0.077;
    sum += texture2D(u_tex, clamp(v_uv + u_dir * 4.0, 0.0, 1.0)) * 0.046;
    sum += texture2D(u_tex, clamp(v_uv + u_dir * 5.0, 0.0, 1.0)) * 0.024;
    sum += texture2D(u_tex, clamp(v_uv + u_dir * 6.0, 0.0, 1.0)) * 0.011;
    gl_FragColor = vec4(sum.rgb, 1.0);
  }
`;

function createLinearTexture(gl) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array([128, 128, 128, 255]),
  );
  return tex;
}

export function createSeparableBlur(gl, quadBuffer, options = {}) {
  const stepScale = options.stepScale ?? 1.0;
  const passes = options.passes ?? 3;
  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }

  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, blurVertSource));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, blurFragSource));
  gl.linkProgram(prog);

  const posLoc = gl.getAttribLocation(prog, 'a_position');
  const texLoc = gl.getUniformLocation(prog, 'u_tex');
  const dirLoc = gl.getUniformLocation(prog, 'u_dir');

  const texA = createLinearTexture(gl);
  const texB = createLinearTexture(gl);
  const fboA = gl.createFramebuffer();
  const fboB = gl.createFramebuffer();

  gl.bindFramebuffer(gl.FRAMEBUFFER, fboA);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texA, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fboB);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texB, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  let curW = 1;
  let curH = 1;

  function ensureSize(w, h) {
    if (curW === w && curH === h) return;
    curW = w;
    curH = h;
    for (const tex of [texA, texB]) {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
  }

  function runPass(srcTex, dstFbo, dx, dy, w, h) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, dstFbo);
    gl.viewport(0, 0, w, h);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, srcTex);
    gl.uniform1i(texLoc, 0);
    gl.uniform2f(dirLoc, dx, dy);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function runBlur(srcTex, srcWidth, srcHeight) {
    const bw = Math.max(1, Math.floor(srcWidth * 0.5));
    const bh = Math.max(1, Math.floor(srcHeight * 0.5));
    ensureSize(bw, bh);

    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.BLEND);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const stepX = stepScale / bw;
    const stepY = stepScale / bh;
    for (let i = 0; i < passes; i++) {
      runPass(i === 0 ? srcTex : texB, fboA, stepX, 0, bw, bh);
      runPass(texA, fboB, 0, stepY, bw, bh);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.enable(gl.BLEND);
  }

  return {
    blurTex: texB,
    runBlur,
  };
}
