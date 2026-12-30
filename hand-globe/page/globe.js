// Draws the Earth, or a cube, in a square canvas of its own. The browser moves and scales that square, which costs
// almost nothing, so the picture is drawn again only when it turns.
self.GlobeView = function (canvas) {
  const SPAN = 1.16; // the square is a little wider than the Earth, for the glow of its air
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('no WebGL2');
  // Every uniform is read by one shader only: phone drivers refuse a program whose two shaders state it differently.
  const VERT = `#version 300 es
  precision highp float; precision highp int;
  out vec2 p;
  void main(){ vec2 c = vec2(float((gl_VertexID & 1) * 4 - 1), float((gl_VertexID >> 1) * 4 - 1)); p = c * ${SPAN}; gl_Position = vec4(c, 0., 1.); }`;
  const FRAG = `#version 300 es
  precision highp float; precision highp int;
  in vec2 p; out vec4 color;
  uniform vec4 turn; uniform float px; uniform sampler2D day; uniform sampler2D night;
  const vec3 SUN = vec3(-.52, .42, .745); const float PI = 3.14159265;
  void main(){
    float r = length(p), edge = clamp((1. - r) / px + .5, 0., 1.);
    float z = sqrt(max(0., 1. - r * r)); vec3 n = vec3(p, z);
    vec3 t = vec3(n.x, turn.z * n.y + turn.w * n.z, turn.z * n.z - turn.w * n.y);
    t = vec3(turn.x * t.x + turn.y * t.z, t.y, turn.x * t.z - turn.y * t.x);
    vec2 uv = vec2(atan(t.x, t.z) / (2. * PI) + .5, .5 - asin(clamp(t.y, -1., 1.)) / PI);
    vec2 gx = dFdx(uv), gy = dFdy(uv); gx.x -= round(gx.x); gy.x -= round(gy.x);
    vec3 land = textureGrad(day, uv, gx, gy).rgb; land *= land;
    vec3 dark = textureGrad(night, uv, gx, gy).rgb;
    float sun = dot(n, SUN), lit = smoothstep(-.12, .75, sun);
    float sea = smoothstep(.0, .12, land.b - land.r);
    float shine = pow(max(0., dot(reflect(-SUN, n), vec3(0., 0., 1.))), 26.) * sea * .32;
    float lamps = smoothstep(.16, .6, dark.r) * (1. - smoothstep(-.1, .22, sun));
    vec3 air = vec3(.25, .52, 1.);
    vec3 c = land * (.035 + 1.35 * lit) + shine * vec3(1., .93, .8) + lamps * vec3(1., .66, .3) * 1.3;
    c += air * pow(1. - z, 3.) * (.12 + .75 * lit);
    c = sqrt(clamp(c, 0., 1.));
    float side = r > 0. ? dot(vec3(p / r, 0.), SUN) : 0.;
    float glow = pow(clamp(1. - (r - 1.) / (${SPAN} - 1.), 0., 1.), 3.) * (.12 + .5 * smoothstep(-.5, .6, side)) * step(r, ${SPAN});
    float out_ = glow * (1. - edge);
    color = vec4(c * edge + sqrt(air) * out_, edge + out_ * .55);
  }`;
  // A solid cube, seen by a ray for every dot, four to a dot so that its edges are smooth.
  const BOX = `#version 300 es
  precision highp float; precision highp int;
  in vec2 p; out vec4 color;
  uniform vec4 turn; uniform vec2 roll; uniform float px;
  const float H = .577; const vec3 SUN = vec3(-.42, .58, .7);
  vec3 into(vec3 n){
    n = vec3(n.x * roll.x - n.y * roll.y, n.x * roll.y + n.y * roll.x, n.z);
    n = vec3(n.x, turn.z * n.y + turn.w * n.z, turn.z * n.z - turn.w * n.y);
    return vec3(turn.x * n.x + turn.y * n.z, n.y, turn.x * n.z - turn.y * n.x);
  }
  vec4 look(vec2 q){
    vec3 o = into(vec3(0., 0., 4.)), d = into(vec3(q, -4.));
    d += vec3(equal(d, vec3(0.))) * 1e-6;
    vec3 a = (-sign(d) * H - o) / d, b = (sign(d) * H - o) / d;
    float near = max(a.x, max(a.y, a.z)), end = min(b.x, min(b.y, b.z));
    if (near > end) return vec4(0.);
    vec3 at = (o + d * near) / H, n = step(vec3(near), a) * -sign(d);
    vec2 f; vec3 c;
    if (n.x != 0.) { f = at.yz; c = n.x > 0. ? vec3(.91, .29, .20) : vec3(.16, .46, .80); }
    else if (n.y != 0.) { f = at.xz; c = n.y > 0. ? vec3(.97, .95, .90) : vec3(.50, .32, .72); }
    else { f = at.xy; c = n.z > 0. ? vec3(.98, .72, .16) : vec3(.16, .62, .40); }
    vec2 e = abs(f) - .66; float r = length(max(e, 0.)) + min(max(e.x, e.y), 0.);
    c = mix(c, vec3(.17, .16, .15), smoothstep(.2, .225, r));
    float lit = max(0., dot(n, into(SUN)));
    return vec4(c * (.62 + .46 * lit), 1.);
  }
  void main(){ float h = px * .25; color = (look(p + vec2(h, h * .5)) + look(p + vec2(-h * .5, h)) + look(p + vec2(-h, -h * .5)) + look(p + vec2(h * .5, -h))) * .25; }`;
  function build(frag) {
    const prog = gl.createProgram();
    for (const [kind, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]]) {
      const s = gl.createShader(kind); gl.shaderSource(s, src.trim()); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(s)); gl.attachShader(prog, s);
    }
    gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(prog));
    const at = n => gl.getUniformLocation(prog, n); return { prog, turn: at('turn'), px: at('px'), roll: at('roll'), day: at('day'), night: at('night') };
  }
  gl.bindVertexArray(gl.createVertexArray());
  const world = build(FRAG), box = build(BOX);
  gl.useProgram(world.prog); gl.uniform1i(world.day, 0); gl.uniform1i(world.night, 1);
  const soft = gl.getExtension('EXT_texture_filter_anisotropic');
  async function load(unit, url) {
    const res = await fetch(url); if (!res.ok) throw new Error(url + ' ' + res.status);
    const bmp = await createImageBitmap(await res.blob());
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texStorage2D(gl.TEXTURE_2D, 12, gl.RGBA8, bmp.width, bmp.height);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, bmp); bmp.close();
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (soft) gl.texParameteri(gl.TEXTURE_2D, soft.TEXTURE_MAX_ANISOTROPY_EXT, 2);
  }
  return {
    SPAN, load: () => Promise.all([load(0, 'day.jpg'), load(1, 'night.jpg')]),
    draw({ cube, yaw, pitch, roll }, size) {
      if (canvas.width !== size) canvas.width = canvas.height = size;
      gl.viewport(0, 0, size, size);
      const u = cube ? box : world; gl.useProgram(u.prog); if (cube) gl.uniform2f(u.roll, Math.cos(roll), Math.sin(roll));
      gl.uniform4f(u.turn, Math.cos(yaw), -Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)); gl.uniform1f(u.px, 2 * SPAN / size);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  };
};
