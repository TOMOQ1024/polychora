import { Vector3 } from "three";

const EPSILON = 1e-10;

function clampMinAbs(x: number, minimum: number): number {
  if (Math.abs(x) < minimum) return x >= 0 ? minimum : -minimum;
  return x;
}

function add(P: Vector3, Q: Vector3) {
  const A = P.clone().multiplyScalar(1 - 2 * P.dot(Q) - Q.lengthSq());
  const B = Q.clone().multiplyScalar(1 + P.lengthSq());
  return A.add(B).divideScalar(
    clampMinAbs(1 - 2 * P.dot(Q) + P.lengthSq() * Q.lengthSq(), EPSILON),
  );
}

function sub(P: Vector3, Q: Vector3) {
  return add(Q.clone().negate(), P);
}

function getLength(P: Vector3) {
  return 2 * Math.atan(P.length());
}

function distance(P: Vector3, Q: Vector3) {
  return getLength(sub(P, Q));
}

function mul(r: number, P: Vector3) {
  if (r === 0 || P.length() === 0) return new Vector3(0, 0, 0);
  return P.clone()
    .normalize()
    .multiplyScalar(Math.tan(r * Math.atan(P.length())));
}

export function mix(P: Vector3, Q: Vector3, t: number) {
  return add(P, mul(t, sub(Q, P)));
}

function antipode(P: Vector3) {
  return P.clone().negate().divideScalar(clampMinAbs(P.lengthSq(), EPSILON));
}

export function mean(...P: Vector3[]) {
  const l = P.map((p) => 2 / (1 + p.lengthSq()));
  const m = l.reduce((a, b) => a + b, 0) - l.length;
  const V = new Vector3(0, 0, 0);
  for (let i = 0; i < P.length; i++) {
    V.add(P[i].clone().multiplyScalar(l[i]));
  }
  const A = mul(0.5, V.divideScalar(clampMinAbs(m, EPSILON)));
  const B = antipode(A);
  return distance(P[0], A) < distance(P[0], B) ? A : B;
}
