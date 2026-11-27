export const fragmentShader = /* glsl */ `
precision highp float;

in vec4 vColor;
in vec4 vViewPosition;
out vec4 fragmentColor;
uniform float opacity;

void main() {
  float e = 0.2;
  vec3 color = 1.0 - e + e * tanh(10.0 * (vColor.rgb - 1.0 + e));
  // Derive the triangle normal from its final, reprojected view position.
  vec3 position = vViewPosition.xyz / vViewPosition.w;
  vec3 normal = cross(dFdx(position), dFdy(position));
  float lengthSquared = dot(normal, normal);
  if (lengthSquared > 0.0) {
    normal *= inversesqrt(lengthSquared);
  }
  // Screen-space derivatives give the normal toward the visible side, also
  // when the material renders both sides in VR.
  vec3 lightDirection = normalize(vec3(-0.45, 0.65, 1.0));
  float diffuse = max(dot(normal, lightDirection), 0.0);
  float brightness = 0.48 + 0.52 * diffuse;
  fragmentColor = vec4(color * brightness, opacity);
}
`;
