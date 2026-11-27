import { BufferAttribute, type Vector3 } from "three";
import type { CoxeterNode } from "@/maths/CoxeterNode";
import { MobiusGyrovectorSphericalSpace3 } from "@/maths/MobiusGyrovectorSphericalSpace3";
import { calculatePermutationParity } from "@/maths/Permutation/CalculatePermutationParity";
import type { Polytope } from "@/maths/Polytope";

// 共通の色定義を定数として抽出
export const POLYGON_COLORS = {
  ab: [1, 1, 0.9],
  ba: [1, 1, 0.9],
  bc: [1, 0.9, 1],
  cb: [1, 0.9, 1],
  cd: [0.9, 1, 1],
  dc: [0.9, 1, 1],
  da: [0.95, 0.95, 1],
  ad: [0.95, 0.95, 1],
  ac: [0.95, 1, 0.95],
  ca: [0.95, 1, 0.95],
  bd: [1, 0.95, 0.95],
  db: [1, 0.95, 0.95],
} as const;

export const SOLID_COLORS = {
  ab: [1, 1, 0.6],
  ba: [1, 1, 0.6],
  bc: [1, 0.6, 1],
  cb: [1, 0.6, 1],
  cd: [0.6, 1, 1],
  dc: [0.6, 1, 1],
  da: [0.6, 0.6, 1],
  ad: [0.6, 0.6, 1],
  ac: [0.6, 1, 0.6],
  ca: [0.6, 1, 0.6],
  bd: [1, 0.6, 0.6],
  db: [1, 0.6, 0.6],
} as const;

/**
 * ポリゴンのインデックスを作成する
 */
function createPolygonIndices(
  vertexCount: number,
  indexOffset: number,
): number[] {
  const indices: number[] = [];
  for (let j = 0; j < vertexCount - 2; j++) {
    const L = (Math.floor(j / 2) + 1) % vertexCount;
    const H = (vertexCount - Math.ceil(j / 2)) % vertexCount;
    indices.push(
      indexOffset + H,
      indexOffset + (j % 2 ? L + 1 : (H + vertexCount - 1) % vertexCount),
      indexOffset + L,
    );
  }
  return indices;
}

/**
 * 平均位置を取得する
 */
function getMeanPosition(
  identicalNodeSets: Set<Set<CoxeterNode>>,
  positionMap: { [key: string]: Vector3 },
): Vector3 {
  return MobiusGyrovectorSphericalSpace3.mean(
    ...[...identicalNodeSets.values()].map(
      (nodeSet) => positionMap[getCanonicalNode(nodeSet)?.coordinate ?? ""],
    ),
  );
}

/**
 * 透明な属性を作成する
 */
function createTransparentAttributes(
  polygons: Set<Polytope>,
  positionMap: { [key: string]: Vector3 },
) {
  const indices: number[] = [];
  const vertices: number[] = [];
  const uvs: number[] = [];
  const UV_DIV = 10;
  let indexOffset = 0;

  for (const polygon of polygons) {
    const vertexCount = polygon.identicalNodeSets.size;
    indices.push(...createPolygonIndices(vertexCount, indexOffset));

    for (let j = 0; j < vertexCount; j++) {
      const nodeSet = [...polygon.identicalNodeSets.values()][j];
      const node = [...nodeSet.values()][0];
      vertices.push(...positionMap[node.coordinate].toArray());

      const n = vertexCount >= 100 ? 0 : vertexCount;
      uvs.push(
        (Math.cos((j * 2 * Math.PI) / n) / 2 + 0.5 + (n % UV_DIV)) / UV_DIV,
        (Math.sin((j * 2 * Math.PI) / n) / 2 + 0.5 + Math.floor(n / UV_DIV)) /
          UV_DIV,
      );
    }
    indexOffset += vertexCount;
  }

  return {
    position: new BufferAttribute(new Float32Array(vertices), 3),
    uv: new BufferAttribute(new Float32Array(uvs), 2),
    indices: new BufferAttribute(new Uint32Array(indices), 1),
  };
}

/**
 * フレーム属性を作成する
 */
function createFrameAttributes(
  polygons: Set<Polytope>,
  positionMap: { [key: string]: Vector3 },
) {
  const indices: number[] = [];
  const vertices: number[] = [];
  const colors: number[] = [];
  let indexOffset = 0;

  for (const polygon of polygons) {
    const color = POLYGON_COLORS[
      polygon.diagram.gens.join("") as keyof typeof POLYGON_COLORS
    ] ?? [1, 1, 1];
    const vertexCount = polygon.identicalNodeSets.size;
    const meanPos = getMeanPosition(polygon.identicalNodeSets, positionMap);

    for (let j = 0; j < vertexCount; j++) {
      const k = (j + 1) % vertexCount;
      indices.push(
        indexOffset + j,
        indexOffset + k,
        indexOffset + k + vertexCount,
        indexOffset + j,
        indexOffset + k + vertexCount,
        indexOffset + j + vertexCount,
      );

      const nodeSet = [...polygon.identicalNodeSets.values()][j];
      const node = [...nodeSet.values()][0];
      vertices.push(...positionMap[node.coordinate].toArray());
      colors.push(...color.map((c) => c * 0.1), 1);
    }

    for (let j = 0; j < vertexCount; j++) {
      const nodeSet = [...polygon.identicalNodeSets.values()][j];
      const node = [...nodeSet.values()][0];
      vertices.push(
        ...MobiusGyrovectorSphericalSpace3.mix(
          positionMap[node.coordinate],
          meanPos,
          0.1,
        ).toArray(),
      );
      colors.push(...color.map(() => 1), 1);
    }
    indexOffset += vertexCount * 2;
  }

  return {
    position: new BufferAttribute(new Float32Array(vertices), 3),
    color: new BufferAttribute(new Float32Array(colors), 4),
    indices: new BufferAttribute(new Uint32Array(indices), 1),
  };
}

/**
 * ノード集合から極小長（語長が最小、同点なら辞書順最小）の代表元（Canonical Node）を取得する。
 * Coxeter群の放物型部分群の剰余類において極小長代表元は一意に存在し、
 * 幾何学的頂点固有の不変な代数的代表元となる。
 */
export function getCanonicalNode(nodes: Iterable<CoxeterNode>): CoxeterNode {
  let canonical: CoxeterNode | null = null;
  for (const node of nodes) {
    if (!canonical) {
      canonical = node;
    } else if (node.coordinate.length < canonical.coordinate.length) {
      canonical = node;
    } else if (
      node.coordinate.length === canonical.coordinate.length &&
      node.coordinate < canonical.coordinate
    ) {
      canonical = node;
    }
  }
  return canonical!;
}

/**
 * 立体フレーム属性を作成する（純代数理論による向き決定）
 */
function createSolidFrameFAttributes(
  polytope: Polytope,
  polygons: Set<Polytope>,
  positionMap: { [key: string]: Vector3 },
) {
  const indexMap = new Map<Polytope, Map<CoxeterNode, number>>();
  const indices: number[] = [];
  const positions: number[] = [];
  const colors: number[] = [];

  // 頂点とインデックスの初期化
  for (const polygon of polygons) {
    const faceMap = new Map<CoxeterNode, number>();
    indexMap.set(polygon, faceMap);
    const meanPos = getMeanPosition(polygon.identicalNodeSets, positionMap);
    const color = SOLID_COLORS[
      polygon.diagram.gens.join("") as keyof typeof SOLID_COLORS
    ] ?? [1, 1, 1];

    for (const nodeSet of polygon.identicalNodeSets) {
      const canonical = getCanonicalNode(nodeSet);
      const vertex = positionMap[canonical.coordinate];
      const idx = positions.length / 3;
      positions.push(
        ...MobiusGyrovectorSphericalSpace3.mix(vertex, meanPos, 0.1).toArray(),
      );
      colors.push(...color, 1);

      // 幾何学的頂点に属するすべてのノードに同一インデックスをマップ
      for (const node of nodeSet) {
        faceMap.set(node, idx);
      }
    }
  }

  const vertexCount = positions.length / 3;
  // 頂点番号の組を安全な整数に収められる場合は、辺ごとの文字列確保を避ける。
  const getDirectedEdgeKey =
    vertexCount ** 2 <= Number.MAX_SAFE_INTEGER
      ? (u: number, v: number) => u * vertexCount + v
      : (u: number, v: number) => `${u}_${v}`;
  const getEdgeKey = (u: number, v: number) =>
    u < v ? getDirectedEdgeKey(u, v) : getDirectedEdgeKey(v, u);

  // 各胞（polyhedron）ごとにエッジ面と頂点コーナー面を純代数的に生成
  const cellMeshMap = new Map<Polytope, [number, number, number][]>();

  for (const polyhedron of polytope.children) {
    // 1. エッジ面（各胞の共有辺に沿った隙間を埋める四角形）
    const cellTriangles: [number, number, number][] = [];
    const searchedEdges = new Set<Polytope>();

    for (const polygon of polyhedron.children) {
      for (const [sibling, edge] of polygon.siblings) {
        if (searchedEdges.has(edge)) continue;
        if (!sibling.identicalNodeSets.isSubsetOf(polyhedron.identicalNodeSets))
          continue;

        searchedEdges.add(edge);

        const nodeSets = [...edge.identicalNodeSets.values()];
        if (nodeSets.length < 2) continue;

        let s = getCanonicalNode(nodeSets[0]);
        let e = getCanonicalNode(nodeSets[1]);
        if (
          s.coordinate.length > e.coordinate.length ||
          (s.coordinate.length === e.coordinate.length &&
            s.coordinate > e.coordinate)
        ) {
          [s, e] = [e, s];
        }

        let poly1 = polygon;
        let poly2 = sibling;
        const edgeGensStr = edge.diagram.gensStr;
        let gen1 = poly1.diagram.gens.filter((c) => c !== edgeGensStr)[0] ?? "";
        let gen2 = poly2.diagram.gens.filter((c) => c !== edgeGensStr)[0] ?? "";
        if (gen1 > gen2) {
          [poly1, poly2] = [poly2, poly1];
          [gen1, gen2] = [gen2, gen1];
        }

        const p_s = indexMap.get(poly1)?.get(s) ?? -1;
        const p_e = indexMap.get(poly1)?.get(e) ?? -1;
        const q_s = indexMap.get(poly2)?.get(s) ?? -1;
        const q_e = indexMap.get(poly2)?.get(e) ?? -1;

        if (p_s === -1 || p_e === -1 || q_s === -1 || q_e === -1) continue;

        const genPolygon =
          poly1.diagram.gens.filter((c) => c !== edgeGensStr)[0] ?? "";
        const genPolyhedron =
          polyhedron.diagram.gens.filter(
            (c) => !poly1.diagram.gens.includes(c),
          )[0] ?? "";
        const genPolychora =
          polytope.diagram.gens.filter(
            (c) => !polyhedron.diagram.gens.includes(c),
          )[0] ?? "";
        const arr = [edgeGensStr, genPolygon, genPolyhedron, genPolychora];
        const permutationParity = calculatePermutationParity(
          polytope.diagram.gens,
          arr,
        );

        const shouldFlip = s.getParity() !== permutationParity;
        if (!shouldFlip) {
          cellTriangles.push([p_s, q_e, p_e], [p_s, q_s, q_e]);
        } else {
          cellTriangles.push([p_e, q_e, p_s], [q_e, q_s, p_s]);
        }
      }
    }

    // 2. 頂点コーナー面（各胞の頂点周りの隙間を埋める多角形）
    const searchedVertices = new Set<Polytope>();
    for (const polygon of polyhedron.children) {
      for (const edge of polygon.children) {
        for (const vertex of edge.children) {
          if (searchedVertices.has(vertex)) continue;
          if (
            !vertex.identicalNodeSets.isSubsetOf(polyhedron.identicalNodeSets)
          )
            continue;

          searchedVertices.add(vertex);
          const faces = new Set<Polytope>([polygon]);
          const edges = new Set<Polytope>();
          let currentFace = polygon;

          while (true) {
            let nextEdgeAndFace: [Polytope, Polytope] | undefined;
            for (const entry of currentFace.siblings) {
              const [sibling, joint] = entry;
              if (
                !edges.has(joint) &&
                joint.children.has(vertex) &&
                sibling.identicalNodeSets.isSubsetOf(
                  polyhedron.identicalNodeSets,
                )
              ) {
                nextEdgeAndFace = entry;
                break;
              }
            }

            if (!nextEdgeAndFace) break;
            const [nextFace, nextEdge]: [Polytope, Polytope] = nextEdgeAndFace;

            if (faces.has(nextFace)) break;
            if (nextFace.visibility) faces.add(nextFace);
            edges.add(nextEdge);
            currentFace = nextFace;
          }

          const facesArr = [...faces];
          if (facesArr.length < 3) continue;

          const vertexNode = getCanonicalNode(
            [...vertex.identicalNodeSets.values()][0],
          );

          const vertexIndices = facesArr.map(
            (f) => indexMap.get(f)?.get(vertexNode) ?? -1,
          );

          if (vertexIndices.includes(-1)) continue;

          const polyIndices = createPolygonIndices(vertexIndices.length, 0);
          for (let k = 0; k < polyIndices.length; k += 3) {
            cellTriangles.push([
              vertexIndices[polyIndices[k]],
              vertexIndices[polyIndices[k + 1]],
              vertexIndices[polyIndices[k + 2]],
            ]);
          }
        }
      }
    }

    // 3. 胞内の三角形メッシュを組み合わせトポロジーにより完全整合化
    if (cellTriangles.length > 0) {
      const edgeToTriangles = new Map<
        ReturnType<typeof getEdgeKey>,
        number[]
      >();

      for (let i = 0; i < cellTriangles.length; i++) {
        const tri = cellTriangles[i];
        for (let j = 0; j < 3; j++) {
          const u = tri[j];
          const v = tri[(j + 1) % 3];
          const key = getEdgeKey(u, v);
          let list = edgeToTriangles.get(key);
          if (!list) {
            list = [];
            edgeToTriangles.set(key, list);
          }
          list.push(i);
        }
      }

      const visited = new Set<number>();

      for (let startIdx = 0; startIdx < cellTriangles.length; startIdx++) {
        if (visited.has(startIdx)) continue;

        visited.add(startIdx);
        const queue = [startIdx];

        for (let i = 0; i < queue.length; i++) {
          const curTri = cellTriangles[queue[i]];

          for (let j = 0; j < 3; j++) {
            const u = curTri[j];
            const v = curTri[(j + 1) % 3];
            const key = getEdgeKey(u, v);

            const neighbors = edgeToTriangles.get(key);
            if (!neighbors) continue;
            for (const nextIdx of neighbors) {
              if (visited.has(nextIdx)) continue;

              const nextTri = cellTriangles[nextIdx];
              let foundForward = false;

              for (let k = 0; k < 3; k++) {
                const nu = nextTri[k];
                const nv = nextTri[(k + 1) % 3];
                if (nu === u && nv === v) foundForward = true;
              }

              if (foundForward) {
                [nextTri[1], nextTri[2]] = [nextTri[2], nextTri[1]];
              }

              visited.add(nextIdx);
              queue.push(nextIdx);
            }
          }
        }
      }

      cellMeshMap.set(polyhedron, cellTriangles);
    }
  }

  // 4. 胞間の境界辺共有による全体の向き統一（代数トポロジー境界伝播）
  const cells = [...polytope.children].filter((c) => cellMeshMap.has(c));
  if (cells.length > 0) {
    // 基準胞（rootNodeを含む胞、または最初の胞）
    const rootNode = getCanonicalNode(polytope.nodes);
    const rootCell = cells.find((c) => c.nodes.has(rootNode)) ?? cells[0];

    // 胞グラフを BFS 走査して全胞の向きを共有面の境界で完全整合化
    const visitedCells = new Set<Polytope>([rootCell]);
    const cellQueue = [rootCell];

    while (cellQueue.length > 0) {
      const curCell = cellQueue.shift()!;
      const curMesh = cellMeshMap.get(curCell)!;

      // curCell の全有向辺を Set に登録
      const curDirectedEdges = new Set<ReturnType<typeof getDirectedEdgeKey>>();
      for (const tri of curMesh) {
        curDirectedEdges.add(getDirectedEdgeKey(tri[0], tri[1]));
        curDirectedEdges.add(getDirectedEdgeKey(tri[1], tri[2]));
        curDirectedEdges.add(getDirectedEdgeKey(tri[2], tri[0]));
      }

      // curCell の各面を通じて隣接胞を探索
      for (const polygon of curCell.children) {
        for (const parent of polygon.parent) {
          if (
            parent === curCell ||
            visitedCells.has(parent) ||
            !cellMeshMap.has(parent)
          )
            continue;

          const neighborCell = parent;
          const neighborMesh = cellMeshMap.get(neighborCell)!;

          // curCell と neighborCell が共有する面の頂点対で有向辺を照合
          let needFlip = false;
          let matched = false;

          checkMatch: for (const tri of neighborMesh) {
            for (let j = 0; j < 3; j++) {
              const u = tri[j];
              const v = tri[(j + 1) % 3];
              // もし curCell に u->v が存在すれば衝突なので反転が必要！
              if (curDirectedEdges.has(getDirectedEdgeKey(u, v))) {
                needFlip = true;
                matched = true;
                break checkMatch;
              }
              // もし curCell に v->u が存在すれば逆向きで適合！
              if (curDirectedEdges.has(getDirectedEdgeKey(v, u))) {
                needFlip = false;
                matched = true;
                break checkMatch;
              }
            }
          }

          if (matched && needFlip) {
            for (let i = 0; i < neighborMesh.length; i++) {
              const t = neighborMesh[i];
              neighborMesh[i] = [t[0], t[2], t[1]];
            }
          }

          visitedCells.add(neighborCell);
          cellQueue.push(neighborCell);
        }
      }
    }

    // 5. 代数的標準旗（Standard Root Flag）による多胞体全体の表裏（外向き）統一
    interface FlagCandidate {
      s: CoxeterNode;
      e: CoxeterNode;
      poly1: Polytope;
      poly2: Polytope;
      cell: Polytope;
      shouldFlip: boolean;
    }

    let canonicalFlag: FlagCandidate | undefined;

    for (const cell of cells) {
      // 空語より短い始点はないため、胞の順で負ける候補は調べなくてよい。
      if (
        canonicalFlag?.s.coordinate === "" &&
        cell.diagram.gensStr.localeCompare(canonicalFlag.cell.diagram.gensStr) >
          0
      )
        continue;

      const sortedPolygons = [...cell.children]
        .filter((p) => p.visibility)
        .sort((a, b) => a.diagram.gensStr.localeCompare(b.diagram.gensStr));

      for (const polygon of sortedPolygons) {
        for (const [sibling, edge] of polygon.siblings) {
          if (!sibling.identicalNodeSets.isSubsetOf(cell.identicalNodeSets))
            continue;

          const nodeSets = [...edge.identicalNodeSets.values()];
          if (nodeSets.length < 2) continue;

          let s = getCanonicalNode(nodeSets[0]);
          let e = getCanonicalNode(nodeSets[1]);
          if (
            s.coordinate.length > e.coordinate.length ||
            (s.coordinate.length === e.coordinate.length &&
              s.coordinate > e.coordinate)
          ) {
            [s, e] = [e, s];
          }

          // 真の基本辺（語長差が厳密に1）のみを旗として採用（縮約によるパリティ反転を防止）
          if (e.coordinate.length - s.coordinate.length !== 1) continue;

          // 既存の比較順を保ち、同順位なら先に見つけた旗を使う。
          const prefixOrder = canonicalFlag
            ? s.coordinate.length - canonicalFlag.s.coordinate.length ||
              s.coordinate.localeCompare(canonicalFlag.s.coordinate) ||
              cell.diagram.gensStr.localeCompare(
                canonicalFlag.cell.diagram.gensStr,
              )
            : -1;
          if (prefixOrder > 0) continue;

          let poly1 = polygon;
          let poly2 = sibling;
          const edgeGensStr = edge.diagram.gensStr;
          let gen1 =
            poly1.diagram.gens.filter((c) => c !== edgeGensStr)[0] ?? "";
          let gen2 =
            poly2.diagram.gens.filter((c) => c !== edgeGensStr)[0] ?? "";
          if (gen1 > gen2) {
            [poly1, poly2] = [poly2, poly1];
            [gen1, gen2] = [gen2, gen1];
          }

          if (
            prefixOrder === 0 &&
            canonicalFlag &&
            poly1.diagram.gensStr.localeCompare(
              canonicalFlag.poly1.diagram.gensStr,
            ) >= 0
          )
            continue;

          const genPolyhedron =
            cell.diagram.gens.filter(
              (c) => !poly1.diagram.gens.includes(c),
            )[0] ?? "";
          const genPolychora =
            polytope.diagram.gens.filter(
              (c) => !cell.diagram.gens.includes(c),
            )[0] ?? "";
          const arr = [edgeGensStr, gen1, genPolyhedron, genPolychora];

          if (
            polytope.diagram.gens.length === arr.length &&
            new Set(arr).size === arr.length
          ) {
            const permutationParity = calculatePermutationParity(
              polytope.diagram.gens,
              arr,
            );
            const shouldFlip = s.getParity() !== permutationParity;
            canonicalFlag = {
              s,
              e,
              poly1,
              poly2,
              cell,
              shouldFlip,
            };
          }
        }
      }
    }

    if (canonicalFlag) {
      const { s, e, poly1, poly2, cell, shouldFlip } = canonicalFlag;
      const p_s = indexMap.get(poly1)?.get(s);
      const p_e = indexMap.get(poly1)?.get(e);
      const q_e = indexMap.get(poly2)?.get(e);

      if (p_s !== undefined && p_e !== undefined && q_e !== undefined) {
        const baseMesh = cellMeshMap.get(cell);
        let foundTri: [number, number, number] | undefined;

        if (baseMesh) {
          for (const tri of baseMesh) {
            const set = new Set(tri);
            if (set.has(p_s) && set.has(p_e) && set.has(q_e)) {
              foundTri = tri;
              break;
            }
          }
        }

        if (foundTri) {
          // foundTri の頂点巡回方向を判定
          // [p_e, q_e, p_s] の巡回:
          // (p_e -> q_e -> p_s -> p_e)
          // これに合致するかどうか
          let isPeQePs = false;
          for (let j = 0; j < 3; j++) {
            if (
              foundTri[j] === p_e &&
              foundTri[(j + 1) % 3] === q_e &&
              foundTri[(j + 2) % 3] === p_s
            ) {
              isPeQePs = true;
              break;
            }
          }

          // レンダラーのカリング基準（CCW）に合わせた外向き（表）判定:
          // shouldFlip と頂点巡回関係により、真の外向き（表）を確定
          const isOutward = shouldFlip ? !isPeQePs : isPeQePs;

          // もし内向き（裏）であれば全胞を一括反転して完全に「全て表」に統一
          if (!isOutward) {
            for (const c of cells) {
              const mesh = cellMeshMap.get(c);
              if (mesh) {
                for (let i = 0; i < mesh.length; i++) {
                  const t = mesh[i];
                  mesh[i] = [t[0], t[2], t[1]];
                }
              }
            }
          }
        }
      }
    }

    for (const c of cells) {
      const mesh = cellMeshMap.get(c);
      if (mesh) {
        for (const tri of mesh) {
          indices.push(tri[0], tri[1], tri[2]);
        }
      }
    }
  }

  return {
    position: new BufferAttribute(new Float32Array(positions), 3),
    color: new BufferAttribute(new Float32Array(colors), 4),
    indices: new BufferAttribute(new Uint32Array(indices), 1),
  };
}

/**
 * 立体フレーム属性を作成する
 */
function createSolidFrameCAttributes(
  polytope: Polytope,
  polyhedra: Set<Polytope>,
  positionMap: { [key: string]: Vector3 },
) {
  const indexMap = new Map<Polytope, Map<CoxeterNode, number>>();
  const indices: number[] = [];
  const positions: number[] = [];
  const colors: number[] = [];

  // 頂点とインデックスの初期化
  for (const polyhedron of polyhedra) {
    const cellMap = new Map<CoxeterNode, number>();
    indexMap.set(polyhedron, cellMap);
    const meanPos = getMeanPosition(polyhedron.identicalNodeSets, positionMap);
    const color = SOLID_COLORS[
      polyhedron.diagram.gens.join("") as keyof typeof SOLID_COLORS
    ] ?? [1, 1, 1];

    for (const nodeSet of polyhedron.identicalNodeSets) {
      const canonical = getCanonicalNode(nodeSet);
      const vertex = positionMap[canonical.coordinate];
      const idx = positions.length / 3;
      positions.push(
        ...MobiusGyrovectorSphericalSpace3.mix(vertex, meanPos, 0.1).toArray(),
      );
      colors.push(...color, 1);

      for (const node of nodeSet) {
        cellMap.set(node, idx);
      }
    }
  }

  // エッジの処理
  for (const polyhedron of polytope.children) {
    const searchedEdges = new Set<Polytope>();
    for (const polygon of polyhedron.children) {
      for (const [sibling, edge] of polygon.siblings) {
        if (searchedEdges.has(edge)) continue;
        if (
          sibling.identicalNodeSets.difference(polyhedron.identicalNodeSets)
            .size > 0
        )
          continue;

        searchedEdges.add(edge);
        const [s, e] = [...edge.identicalNodeSets.values()].map((n) =>
          getCanonicalNode(n),
        );
        indices.push(
          indexMap.get(polyhedron)?.get(s) ?? -1,
          indexMap.get(sibling)?.get(s) ?? -1,
          indexMap.get(polyhedron)?.get(e) ?? -1,
          indexMap.get(sibling)?.get(s) ?? -1,
          indexMap.get(sibling)?.get(e) ?? -1,
          indexMap.get(polyhedron)?.get(e) ?? -1,
        );
      }
    }
  }

  // 頂点の処理
  for (const polyhedron of polytope.children) {
    const searchedVertices = new Set<Polytope>();
    for (const polygon of polyhedron.children) {
      for (const edge of polygon.children) {
        for (const vertex of edge.children) {
          if (searchedVertices.has(vertex)) continue;
          if (
            vertex.identicalNodeSets.difference(polyhedron.identicalNodeSets)
              .size > 0
          )
            continue;

          searchedVertices.add(vertex);
          const faces = new Set<Polytope>([polygon]);
          const edges = new Set<Polytope>();
          let currentFace: Polytope | undefined = polygon;

          while (true) {
            const nextEdgeAndFace: [Polytope, Polytope] | undefined = [
              ...(currentFace?.siblings ?? []),
            ].find(
              ([sibling, joint]) =>
                !edges.has(joint) &&
                joint.children.has(vertex) &&
                sibling.identicalNodeSets.difference(
                  polyhedron.identicalNodeSets,
                ).size === 0,
            );

            if (!nextEdgeAndFace) break;
            const [nextFace, nextEdge]: [Polytope, Polytope] = nextEdgeAndFace;

            if (faces.has(nextFace)) break;
            if (nextFace.visibility) faces.add(nextFace);
            edges.add(nextEdge);
            currentFace = nextFace;
          }

          const vertexNode = getCanonicalNode(
            [...vertex.identicalNodeSets.values()][0],
          );
          const vertexIndices = [...faces].map(
            (f) => indexMap.get(f)?.get(vertexNode) ?? -1,
          );

          indices.push(
            ...createPolygonIndices(vertexIndices.length, 0).map(
              (i) => vertexIndices[i],
            ),
          );
        }
      }
    }
  }

  return {
    position: new BufferAttribute(new Float32Array(positions), 3),
    color: new BufferAttribute(new Float32Array(colors), 4),
    indices: new BufferAttribute(new Uint32Array(indices), 1),
  };
}

/**
 * 属性を作成する
 */
export function CreateAttributes(
  positionMap: { [key: string]: Vector3 },
  polytope: Polytope,
  mode: "transparent" | "frame" | "solidframe-f" | "solidframe-c",
) {
  const polygons = new Set<Polytope>();
  for (const node of polytope.nodes) {
    for (const polytope of node.polytopes) {
      if (polytope.diagram.getDimension() === 2 && polytope.visibility) {
        polygons.add(polytope);
      }
    }
  }

  switch (mode) {
    case "transparent":
      return createTransparentAttributes(polygons, positionMap);
    case "frame":
      return createFrameAttributes(polygons, positionMap);
    case "solidframe-f":
      return createSolidFrameFAttributes(polytope, polygons, positionMap);
    case "solidframe-c": {
      const cells = new Set<Polytope>();
      for (const node of polytope.nodes) {
        for (const polytope of node.polytopes) {
          if (polytope.diagram.getDimension() === 3 && polytope.visibility) {
            cells.add(polytope);
          }
        }
      }
      return createSolidFrameCAttributes(polytope, cells, positionMap);
    }
  }
}
