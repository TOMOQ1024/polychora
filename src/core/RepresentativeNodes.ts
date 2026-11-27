import type { CoxeterNode } from "@/maths/CoxeterNode";

/**
 * 代表ノードを取得する
 */
export function GetRepresentativeNodes(nodes: Record<string, CoxeterNode>) {
  const representativeNodes = new Set<CoxeterNode>();
  for (const node of Object.values(nodes)) {
    const representative = node.identicalNodes.values().next().value;
    if (!representative) throw new Error("A vertex has no representative node");
    representativeNodes.add(representative);
  }
  return representativeNodes;
}
