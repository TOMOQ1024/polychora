import { Matrix4, type Vector3 } from "three";

/** 単位方向と w 軸が張る平面で回転し、直交補空間を固定する。 */
export function makeSphericalRotation(direction: Vector3, angle: number) {
  const { x, y, z } = direction;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const delta = cos - 1;
  const xy = delta * x * y;
  const xz = delta * x * z;
  const yz = delta * y * z;
  return new Matrix4().set(
    1 + delta * x * x,
    xy,
    xz,
    -sin * x,
    xy,
    1 + delta * y * y,
    yz,
    -sin * y,
    xz,
    yz,
    1 + delta * z * z,
    -sin * z,
    sin * x,
    sin * y,
    sin * z,
    cos,
  );
}
