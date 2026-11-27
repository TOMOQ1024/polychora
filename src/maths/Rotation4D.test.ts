import { Vector3, Vector4 } from "three";
import { makeSphericalRotation } from "./Rotation4D";

test("a quarter turn moves the stereographic origin in the drag direction", () => {
  const rotation = makeSphericalRotation(new Vector3(1, 0, 0), Math.PI / 2);
  const origin = new Vector4(0, 0, 0, -1).applyMatrix4(rotation);
  expect(origin.x).toBeCloseTo(1, 14);
  expect(origin.w).toBeCloseTo(0, 14);
  expect(new Vector4(0, 1, 0, 0).applyMatrix4(rotation).toArray()).toEqual([
    0, 1, 0, 0,
  ]);
});

test("drag rotations preserve spherical distances and are reversible", () => {
  const direction = new Vector3(1, -2, 3).normalize();
  const a = new Vector4(1, 2, 3, 4).normalize();
  const b = new Vector4(-3, 4, 1, -2).normalize();
  const rotation = makeSphericalRotation(direction, 0.7);
  const undo = makeSphericalRotation(direction, -0.7);
  const rotatedA = a.clone().applyMatrix4(rotation);
  const rotatedB = b.clone().applyMatrix4(rotation);
  expect(rotatedA.dot(rotatedB)).toBeCloseTo(a.dot(b), 14);
  expect(rotatedA.applyMatrix4(undo).sub(a).length()).toBeCloseTo(0, 14);
});
