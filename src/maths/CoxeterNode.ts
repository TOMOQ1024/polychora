import type { CoxeterDynkinDiagram } from "./CoxeterDynkinDiagram";
import { Polytope } from "./Polytope";

export class CoxeterNode {
  readonly siblings: Record<string, CoxeterNode | null>;
  readonly polytopes: Polytope[] = [];
  identicalNodes: Set<CoxeterNode> = new Set([this]);

  static readonly MAX_PENDING_NODES = 10000;

  constructor(
    readonly diagram: CoxeterDynkinDiagram,
    readonly coordinate = "",
  ) {
    this.siblings = Object.fromEntries(diagram.gens.map((gen) => [gen, null]));
  }

  build() {
    const queue: CoxeterNode[] = [this];
    for (let index = 0; index < queue.length; index++) {
      for (const gen of this.diagram.gens) {
        const neighbor = queue[index].addSiblingIfNotExist(gen);
        if (neighbor) queue.push(neighbor);
      }
      if (queue.length - index - 1 > CoxeterNode.MAX_PENDING_NODES) {
        throw new Error("Too many nodes to search");
      }
    }
    return this;
  }

  nodes(gens = this.diagram.gens) {
    const searchedNodes: Record<string, CoxeterNode> = {};
    const queue: CoxeterNode[] = [this];

    for (let index = 0; index < queue.length; index++) {
      for (const gen of gens) {
        const sibling = queue[index].siblings[gen];
        if (sibling && !searchedNodes[sibling.coordinate]) {
          searchedNodes[sibling.coordinate] = sibling;
          queue.push(sibling);
        }
      }
    }
    return searchedNodes;
  }

  private addSiblingIfNotExist(gen: string) {
    if (this.siblings[gen]) return null;

    for (const other of this.diagram.gens) {
      if (other === gen) continue;
      // (other · gen)^m = 1 から、すでに作られた最後の辺を閉じる。
      const [order] = this.diagram.labels[other + gen];
      let neighbor: CoxeterNode | null = this;
      for (let i = 0; i < 2 * order - 1 && neighbor; i++) {
        neighbor = neighbor.siblings[i % 2 === 0 ? other : gen];
      }
      if (neighbor) {
        this.link(gen, neighbor);
        return null;
      }
    }

    const neighbor = new CoxeterNode(this.diagram, this.coordinate + gen);
    this.link(gen, neighbor);
    return neighbor;
  }

  private link(gen: string, neighbor: CoxeterNode) {
    this.siblings[gen] = neighbor;
    neighbor.siblings[gen] = this;
    if (this.diagram.nodeMarks[gen] === "o") {
      neighbor.identicalNodes = this.identicalNodes.add(neighbor);
    }
  }

  buildPolytope() {
    const polytope = new Polytope(this.diagram);
    polytope.nodes = new Set(Object.values(this.nodes()));
    for (const node of polytope.nodes) {
      node.polytopes.push(polytope);
      polytope.identicalNodeSets.add(node.identicalNodes);
    }
    polytope.build();
    return polytope;
  }

  getParity() {
    return this.coordinate.length % 2;
  }
}
