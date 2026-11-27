export const vertexShader = /* glsl */ `
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform mat4 rotation4D;
uniform bool rotatedIn4D;

attribute vec3 position;
attribute vec4 color;

varying vec4 vColor;
varying vec2 vDepth;

void main() {
  vec4 point = vec4(position, 1.0);
  if (rotatedIn4D) {
    float radiusSquared = dot(position, position);
    vec4 sphere = vec4(2.0 * position, radiusSquared - 1.0) / (1.0 + radiusSquared);
    vec4 rotated = rotation4D * sphere;
    float distanceToPole = 1.0 - rotated.w;
    // Apply stereographic projection in homogeneous coordinates so the camera
    // can clip vertices near the pole before perspective division.
    float denominator = 0.5 * (dot(rotated.xyz, rotated.xyz) + distanceToPole * distanceToPole);
    point = vec4(rotated.xyz, max(denominator, 1e-8));
  }
  vec4 viewPosition = modelViewMatrix * point;
  vDepth = vec2(-viewPosition.z, point.w);
  gl_Position = projectionMatrix * viewPosition;
  vColor = color;
}
`;
