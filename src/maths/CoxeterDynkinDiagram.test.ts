import {
  CoxeterDynkinDiagram,
  parseCoxeterLabel,
} from "./CoxeterDynkinDiagram";

test("a label edit updates both entries and preserves the original diagram", () => {
  const original = new CoxeterDynkinDiagram({ ba: [3, 1] }, { a: "x", b: "o" });
  const edited = original.withLabel("ba", [5, 2]);

  expect(edited.labels.ab).toEqual([5, 2]);
  expect(edited.labels.ba).toEqual([5, 2]);
  expect(original.labels.ab).toEqual([3, 1]);
  expect(original.labels.ba).toEqual([3, 1]);
});

test("every inactive connected component contributes zero dimensions", () => {
  const diagram = new CoxeterDynkinDiagram(
    { ab: [3, 1], ac: [2, 1], bc: [2, 1] },
    { a: "o", b: "o", c: "x" },
  );

  expect(diagram.getDimension()).toBe(1);
  expect(diagram.isVolumeless()).toBe(true);
  expect(diagram.toggleNode("a").getDimension()).toBe(3);
});

test.each(["0", "5/0", "5/", "9007199254740992"])(
  "rejects invalid label %s",
  (text) => expect(parseCoxeterLabel(text)).toBeUndefined(),
);
