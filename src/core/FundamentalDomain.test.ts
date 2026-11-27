import { getCombinations } from "@/maths/CombinationUtils";
import { CoxeterDynkinDiagram } from "@/maths/CoxeterDynkinDiagram";
import { CoxeterNode } from "@/maths/CoxeterNode";
import { GetFundamentalDomain } from "./FundamentalDomain";
import { CreatePolychoronGeometry } from "./Geometry";

const generators = ["a", "b", "c", "d"];
const pairs = getCombinations(generators, 2).map((pair) => pair.join(""));
type Label = [number, number];
const rightAngle: Label = [2, 1];

function buildDiagram(overrides: Record<string, Label>) {
  return new CoxeterDynkinDiagram(
    Object.fromEntries(
      pairs.map((pair) => [pair, overrides[pair] ?? rightAngle]),
    ),
    { a: "x", b: "o", c: "x", d: "o" },
  );
}

const sphericalDiagrams: Record<string, Label>[] = [
  {},
  ...pairs.flatMap<Record<string, Label>>((pair) => [
    { [pair]: [3, 1] },
    { [pair]: [4, 1] },
  ]),
  ...getCombinations(pairs, 2).flatMap<Record<string, Label>>(
    ([first, second]) => [
      { [first]: [3, 1], [second]: [3, 1] },
      { [first]: [3, 1], [second]: [4, 1] },
      { [first]: [4, 1], [second]: [3, 1] },
    ],
  ),
  ...getCombinations(pairs, 3)
    .filter((subset) => new Set(subset.join("")).size === 4)
    .map((subset) =>
      Object.fromEntries<Label>(subset.map((pair) => [pair, [3, 1]])),
    ),
  { ab: [4, 1], bc: [3, 1], cd: [3, 1] },
  { ab: [5, 1], bc: [3, 1], cd: [3, 1] },
  { ab: [5, 2], bc: [3, 1], cd: [3, 1] },
];

test.each(sphericalDiagrams.map((diagram) => [diagram] as const))(
  "constructs unit mirrors and the Wythoff seed for %j",
  (overrides) => {
    const diagram = buildDiagram(overrides);
    const { normals, seed } = GetFundamentalDomain(diagram);

    for (const generator of generators) {
      expect(normals[generator].lengthSq()).toBeCloseTo(1, 12);
    }
    for (const pair of pairs) {
      const [numerator, denominator] = diagram.labels[pair];
      expect(normals[pair[0]].dot(normals[pair[1]])).toBeCloseTo(
        -Math.cos((Math.PI * denominator) / numerator),
        12,
      );
    }

    expect(seed.lengthSq()).toBeCloseTo(1, 12);
    const ringedDistance = normals.a.dot(seed);
    expect(ringedDistance).toBeGreaterThan(0);
    expect(normals.c.dot(seed)).toBeCloseTo(ringedDistance, 12);
    expect(normals.b.dot(seed)).toBeCloseTo(0, 12);
    expect(normals.d.dot(seed)).toBeCloseTo(0, 12);
  },
);

test.each(getCombinations(generators, 3))(
  "rejects the singular Gram matrix of the affine triangle %s%s%s",
  (a, b, c) => {
    const diagram = buildDiagram({
      [a + b]: [3, 1],
      [b + c]: [3, 1],
      [a + c]: [3, 1],
    });
    expect(() => GetFundamentalDomain(diagram)).toThrow("positive definite");
  },
);

test("rejects an affine diagram before expanding the group graph", () => {
  const diagram = buildDiagram({
    ab: [3, 1],
    bc: [3, 1],
    ac: [3, 1],
  }).toggleNode("d");
  const build = jest.spyOn(CoxeterNode.prototype, "build");
  try {
    expect(() => CreatePolychoronGeometry(diagram)).toThrow(
      "positive definite",
    );
    expect(build).not.toHaveBeenCalled();
  } finally {
    build.mockRestore();
  }
});
