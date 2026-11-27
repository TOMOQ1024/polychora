import type { CoxeterDynkinDiagram } from "./CoxeterDynkinDiagram";
import type { CoxeterNode } from "./CoxeterNode";

function haveSameVertices(a: Polytope, b: Polytope): boolean {
  return (
    a.identicalNodeSets.size === b.identicalNodeSets.size &&
    a.identicalNodeSets.isSubsetOf(b.identicalNodeSets)
  );
}

export class Polytope {
  nodes: Set<CoxeterNode> = new Set();
  identicalNodeSets: Set<Set<CoxeterNode>> = new Set();
  siblings: Map<Polytope, Polytope> = new Map(); // sibling, joint
  children: Set<Polytope> = new Set();
  visibility: boolean = true;

  private builtDiagram?: CoxeterDynkinDiagram;
  private processedNodesByGenerator?: Map<string, Set<CoxeterNode>>;

  // CoxeterNodeから多面体構造を構築する
  constructor(
    public diagram: CoxeterDynkinDiagram,
    public parent: Set<Polytope> = new Set(),
  ) {}

  build() {
    const initialDiagram = this.diagram;
    if (this.builtDiagram === initialDiagram) {
      // 別の親が同じ子を共有する場合も、最新の親集合で隣接を更新する。
      this.updateSiblingRelations();
      return;
    }

    // 生成元の組み合わせごとに処理
    for (const rmGen of initialDiagram.gens) {
      const diagram = this.diagram.withoutGen(rmGen);
      const isVolumeless = diagram.isVolumeless();
      const visitedNodes = new Set<CoxeterNode>();
      this.processedNodesByGenerator ??= new Map();
      let processedNodes = this.processedNodesByGenerator.get(rmGen);
      if (!processedNodes) {
        processedNodes = new Set();
        this.processedNodesByGenerator.set(rmGen, processedNodes);
      }

      // バッチ処理のためのキュー
      const processingQueue: { node: CoxeterNode; subpolytope: Polytope }[] =
        [];

      for (const node of this.nodes) {
        if (visitedNodes.has(node)) continue;

        const connectedNodes = this.collectConnectedNodes(
          node,
          diagram,
          visitedNodes,
        );
        if (processedNodes.has(node)) continue;
        processedNodes.add(node);
        const subpolytope = new Polytope(diagram);
        subpolytope.nodes = connectedNodes;
        subpolytope.registerVertices();

        const alternativeSubpolytope = this.findAlternativeSubpolytope(
          subpolytope,
          node,
        );

        if (alternativeSubpolytope) {
          subpolytope.visibility = false;
          if (
            alternativeSubpolytope.diagram.gens.length > diagram.gens.length
          ) {
            alternativeSubpolytope.diagram = diagram;
          }
          processingQueue.push({
            node,
            subpolytope: alternativeSubpolytope,
          });
        } else {
          processingQueue.push({ node, subpolytope });
        }
      }

      // バッチ処理の実行
      for (const { node, subpolytope } of processingQueue) {
        if (!isVolumeless && !this.hasEquivalentChild(subpolytope, node)) {
          subpolytope.visibility = true;
          this.children.add(subpolytope);
          subpolytope.parent.add(this);
          if (this.diagram.gens.length > 0) subpolytope.build();
        }
      }
    }

    if (this.diagram === initialDiagram) this.builtDiagram = initialDiagram;
    this.updateSiblingRelations();
  }

  private collectConnectedNodes(
    startNode: CoxeterNode,
    diagram: CoxeterDynkinDiagram,
    visitedNodes: Set<CoxeterNode>,
  ): Set<CoxeterNode> {
    const stack = [startNode];
    const result = new Set<CoxeterNode>([startNode]);
    visitedNodes.add(startNode);

    while (true) {
      const currentNode = stack.pop();
      if (!currentNode) break;

      for (const gen of diagram.gens) {
        const nextNode = currentNode.siblings[gen];
        if (nextNode && !visitedNodes.has(nextNode)) {
          visitedNodes.add(nextNode);
          stack.push(nextNode);
          result.add(nextNode);
        }
      }
    }

    return result;
  }

  private registerVertices() {
    for (const node of this.nodes) {
      const identicalNodes = node.identicalNodes;
      if (this.identicalNodeSets.has(identicalNodes)) continue;
      this.identicalNodeSets.add(identicalNodes);
      for (const n of identicalNodes) {
        n.polytopes.push(this);
      }
    }
  }

  private findAlternativeSubpolytope(
    subpolytope: Polytope,
    node: CoxeterNode,
  ): Polytope | undefined {
    for (const candidate of node.polytopes) {
      if (
        candidate !== subpolytope &&
        candidate.visibility &&
        haveSameVertices(candidate, subpolytope)
      ) {
        return candidate;
      }
    }

    return undefined;
  }

  private hasEquivalentChild(
    subpolytope: Polytope,
    node: CoxeterNode,
  ): boolean {
    // 同じ頂点集合を持つ子は、この頂点に登録された多胞体の中にある。
    for (const candidate of node.polytopes) {
      if (
        this.children.has(candidate) &&
        haveSameVertices(candidate, subpolytope)
      )
        return true;
    }
    return false;
  }

  private updateSiblingRelations() {
    for (const child of this.children) {
      for (const sibling of child.parent) {
        if (sibling === this) continue;
        this.siblings.set(sibling, child);
        sibling.siblings.set(this, child);
      }
    }
  }
}
