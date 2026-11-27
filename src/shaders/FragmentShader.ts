export const fragmentShader = /* glsl */ `
precision highp float;

varying vec4 vColor;
varying vec2 vDepth;
uniform float opacity;

float tanh(float x) {
  return (exp(x) - exp(-x)) / (exp(x) + exp(-x));
}

vec3 tanh(vec3 x) {
  return (exp(x) - exp(-x)) / (exp(x) + exp(-x));
}

void main() {
  float e = 0.2;
  vec3 color = 1.0 - e + e * tanh(30.0 * (vColor.rgb - 1.0 + e));
  float depth = vDepth.x / vDepth.y;
  float brightness = (1.5 - tanh(clamp(depth, -10.0, 10.0))) / 2.0;
  gl_FragColor = vec4(color * brightness, opacity);
}
`;
