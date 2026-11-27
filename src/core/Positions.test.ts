import { CoxeterDynkinDiagram } from "@/maths/CoxeterDynkinDiagram";
import { CoxeterNode } from "@/maths/CoxeterNode";
import { GetFundamentalDomain } from "./FundamentalDomain";
import { GetPositions } from "./Positions";
import { GetRepresentativeNodes } from "./RepresentativeNodes";

test("the regular 5-cell has unit vertices with pairwise dot products of -1/4", () => {
  const diagram = CoxeterDynkinDiagram.fromStringMatrix(
    [
      ["1", "3", "2", "2"],
      ["3", "1", "3", "2"],
      ["2", "3", "1", "3"],
      ["2", "2", "3", "1"],
    ],
    ["o", "o", "o", "x"],
  );
  const graph = new CoxeterNode(diagram).build();
  const representatives = GetRepresentativeNodes(graph.nodes());
  const positions = GetPositions(
    representatives,
    GetFundamentalDomain(diagram),
  );
  const vertices = [...representatives].map(
    (node) => positions[node.coordinate],
  );

  expect(vertices).toHaveLength(5);
  for (const [index, vertex] of vertices.entries()) {
    expect(vertex.lengthSq()).toBeCloseTo(1, 12);
    for (const other of vertices.slice(index + 1)) {
      expect(vertex.dot(other)).toBeCloseTo(-1 / 4, 12);
    }
  }
});
