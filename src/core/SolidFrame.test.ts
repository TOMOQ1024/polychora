import { CoxeterDynkinDiagram } from "@/maths/CoxeterDynkinDiagram";
import { CreatePolychoronGeometry } from "./Geometry";

describe("SolidFrame Geometry test", () => {
  let errorSpy: jest.SpyInstance;

  beforeEach(() => {
    errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    errorSpy.mockRestore();
  });

  test("default polychora builds without errors", () => {
    const diagram = new CoxeterDynkinDiagram(
      {
        ab: [2, 1],
        ba: [2, 1],
        bc: [2, 1],
        cb: [2, 1],
        cd: [2, 1],
        dc: [2, 1],
        ad: [2, 1],
        da: [2, 1],
        ac: [2, 1],
        ca: [2, 1],
        bd: [2, 1],
        db: [2, 1],
      },
      { a: "x", b: "x", c: "x", d: "x" },
    );
    expect(() => CreatePolychoronGeometry(diagram, false)).not.toThrow();
    expect(errorSpy).not.toHaveBeenCalled();
  });

  test("target polychora with 4-face vertex corners (c=o) builds without parity loop errors", () => {
    const diagram = new CoxeterDynkinDiagram(
      {
        ab: [4, 1],
        ba: [4, 1],
        bc: [3, 1],
        cb: [3, 1],
        cd: [3, 1],
        dc: [3, 1],
        ad: [2, 1],
        da: [2, 1],
        ac: [2, 1],
        ca: [2, 1],
        bd: [2, 1],
        db: [2, 1],
      },
      { a: "x", b: "x", c: "o", d: "x" },
    );
    expect(() => CreatePolychoronGeometry(diagram, false)).not.toThrow();
    expect(errorSpy).not.toHaveBeenCalled();
  });
});
