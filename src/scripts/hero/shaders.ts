/** Pixel coordinates (y down) to clip space, shared by everything in the hero. */
export const pxVertex = /* glsl */ `
  uniform vec2 uRes;
  vec4 toClip(vec2 px) { vec2 c = px / uRes * 2.0 - 1.0; return vec4(c.x, -c.y, 0.0, 1.0); }
`;

export const fullscreenVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

/** Cheap fluid: velocity in xy carries both itself and the "wet" amount in z. */
export const liquidFragment = /* glsl */ `
  uniform sampler2D uPrev;
  uniform vec2 uTexel, uFrom, uTo, uVelocity;
  uniform float uAspect, uDt, uForce, uRadius;
  varying vec2 vUv;
  void main() {
    vec2 at = vUv - texture2D(uPrev, vUv).xy * uDt * 0.55;
    vec4 q = texture2D(uPrev, at);
    vec4 around = 0.25 * (
      texture2D(uPrev, at + vec2(uTexel.x, 0.0)) + texture2D(uPrev, at - vec2(uTexel.x, 0.0)) +
      texture2D(uPrev, at + vec2(0.0, uTexel.y)) + texture2D(uPrev, at - vec2(0.0, uTexel.y)));
    q = mix(q, around, 0.22);
    q.xy *= exp(-uDt * 1.9);
    q.z *= exp(-uDt * 0.95);

    vec2 k = vec2(uAspect, 1.0);
    vec2 pa = (vUv - uFrom) * k, ba = (uTo - uFrom) * k;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
    float d = length(pa - ba * h) / uRadius;
    float splat = exp(-d * d) * uForce;
    q.xy += uVelocity * splat * 0.6;
    q.z = min(1.0, q.z + splat * 0.55);
    gl_FragColor = vec4(q.xyz, 1.0);
  }
`;

export const portraitVertex = /* glsl */ `
  ${pxVertex}
  uniform vec4 uRect;
  varying vec2 vPx;
  void main() { vPx = uRect.xy + (position.xy * 0.5 + 0.5) * uRect.zw; gl_Position = toClip(vPx); }
`;

/** The photo woven on the commit's draft. Where the liquid passes, the threads part. */
export const portraitFragment = /* glsl */ `
  uniform sampler2D uPhoto, uDraft, uLiquid;
  uniform vec2 uRes;
  uniform vec4 uRect;
  uniform float uCell, uPixel, uTile, uIntro, uTime;
  uniform vec3 uInk, uCoral, uThread, uMist;
  varying vec2 vPx;
  const float R = 0.65;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  vec4 photo(vec2 px) { vec2 uv = px / uRect.zw; return texture2D(uPhoto, vec2(uv.x, 1.0 - uv.y)); }
  float light(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

  void main() {
    vec2 uv = vPx / uRes;
    vec4 liquid = texture2D(uLiquid, vec2(uv.x, 1.0 - uv.y));
    vec2 flow = liquid.xy * vec2(1.0, -1.0);
    vec2 local = vPx - uRect.xy;

    vec2 p = local - flow * 46.0;
    vec2 g = 0.5 * vec2(p.x / uCell + p.y / (uCell * R), -p.x / uCell + p.y / (uCell * R));
    vec2 id = floor(g);
    vec2 f = abs(fract(g) - 0.5);
    vec2 c = id + 0.5;
    vec4 at = photo(vec2(c.x - c.y, (c.x + c.y) * R) * uCell);
    // Lift the shadows: a dark jacket should still be made of thread.
    float l = pow(light(at.rgb), 0.6) * at.a;

    float tone = floor(texture2D(uDraft, (mod(id, uTile) + 0.5) / uTile).r * 255.0 + 0.5);
    float grow = smoothstep(0.0, 1.0, uIntro * 2.2 - hash(id) * 1.2);
    float size = 0.5 * pow(smoothstep(0.03, 0.96, l), 0.62) * grow;
    float aa = uPixel / uCell;
    float cell = (1.0 - smoothstep(size - aa, size + aa, max(f.x, f.y))) * step(0.02, size);
    vec3 warp = uCoral * mix(0.42, 1.1, l);
    vec3 weft = mix(uThread * 1.25, uMist, smoothstep(0.1, 0.9, l));
    vec3 ground = mix(uThread * 0.8, uMist * 0.62, l);
    vec3 woven = tone > 1.5 ? warp : tone > 0.5 ? weft : ground;

    float edge = liquid.z + (noise(vPx * 0.018 + uTime * 0.25) - 0.5) * 0.24 * smoothstep(0.02, 0.3, liquid.z);
    float clear = smoothstep(0.34, 0.4, edge);
    float rim = smoothstep(0.24, 0.34, edge) * (1.0 - clear);
    vec4 real = photo(local - flow * 20.0);
    vec3 plain = mix(uInk, real.rgb, real.a);

    // Mix premultiplied, so the empty cells around the figure never tint the liquid's edge.
    vec4 cloth = vec4(mix(woven, uInk, rim * 0.65), 1.0) * cell;
    vec4 color = mix(cloth, vec4(plain, 1.0), clear);
    gl_FragColor = color * (1.0 - smoothstep(0.7, 0.97, local.y / uRect.w));
  }
`;

export const lineVertex = /* glsl */ `
  ${pxVertex}
  attribute float aHeat;
  varying float vHeat;
  void main() { vHeat = aHeat; gl_Position = toClip(position.xy); }
`;
export const lineFragment = /* glsl */ `
  uniform vec3 uThread, uCoral;
  varying float vHeat;
  void main() {
    float hot = clamp(vHeat, 0.0, 1.0);
    float a = mix(0.62, 0.95, hot) * step(-0.5, vHeat);
    gl_FragColor = vec4(mix(uThread, uCoral, hot) * a, a);
  }
`;

export const pointVertex = /* glsl */ `
  ${pxVertex}
  uniform float uDpr;
  attribute float aSize, aHeat;
  varying float vHeat;
  void main() { vHeat = aHeat; gl_Position = toClip(position.xy); gl_PointSize = aSize * uDpr; }
`;
export const pointFragment = /* glsl */ `
  uniform vec3 uNode, uCoral;
  varying float vHeat;
  void main() {
    vec2 p = abs(gl_PointCoord - 0.5) * 2.0;
    float d = p.x + p.y / 0.65;
    float a = 1.0 - smoothstep(0.86, 1.0, d);
    gl_FragColor = vec4(mix(uNode, uCoral, clamp(vHeat, 0.0, 1.0)) * a, a);
  }
`;
