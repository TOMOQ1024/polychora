export type CoxeterLabel = readonly [numerator: number, denominator: number];
export type NodeMark = "o" | "x";

export function parseCoxeterLabel(value: string): CoxeterLabel | undefined {
  if (!/^\d+(\/\d+)?$/.test(value)) return undefined;
  const [numerator, denominator = 1] = value.split("/").map(Number);
  if (
    !Number.isSafeInteger(numerator) ||
    !Number.isSafeInteger(denominator) ||
    numerator < 1 ||
    denominator < 1
  )
    return undefined;
  return [numerator, denominator];
}

export class CoxeterDynkinDiagram {
  readonly labels: Readonly<Record<string, CoxeterLabel>>;
  readonly nodeMarks: Readonly<Record<string, NodeMark>>;
  readonly gens: readonly string[];
  readonly gensStr: string;

  private activeGenerators?: readonly string[];
  private readonly subdiagrams = new Map<string, CoxeterDynkinDiagram>();

  constructor(
    labels: Readonly<Record<string, CoxeterLabel>>,
    nodeMarks: Readonly<Record<string, NodeMark>>,
  ) {
    this.gens = Object.keys(nodeMarks);
    this.gensStr = this.gens.join("");
    this.nodeMarks = { ...nodeMarks };

    const symmetricLabels: Record<string, CoxeterLabel> = {};
    for (const [i, a] of this.gens.entries()) {
      for (const b of this.gens.slice(i + 1)) {
        const label = labels[a + b] ?? labels[b + a];
        if (!label) throw new Error(`Missing Coxeter label for ${a + b}`);
        symmetricLabels[a + b] = [label[0], label[1]];
        symmetricLabels[b + a] = symmetricLabels[a + b];
      }
    }
    this.labels = symmetricLabels;
  }

  static fromStringMatrix(matrix: string[][], marks: NodeMark[]) {
    const gens = marks.map((_, i) => String.fromCharCode(97 + i));
    const labels: Record<string, CoxeterLabel> = {};
    for (const [i, a] of gens.entries()) {
      for (let j = i + 1; j < gens.length; j++) {
        const label = parseCoxeterLabel(matrix[i]?.[j] ?? "");
        if (!label) throw new Error(`Invalid Coxeter label for ${a + gens[j]}`);
        labels[a + gens[j]] = label;
      }
    }
    return new CoxeterDynkinDiagram(
      labels,
      Object.fromEntries(gens.map((gen, i) => [gen, marks[i]])),
    );
  }

  withLabel(pair: string, label: CoxeterLabel) {
    const [a, b] = pair;
    return new CoxeterDynkinDiagram(
      { ...this.labels, [a + b]: label, [b + a]: label },
      this.nodeMarks,
    );
  }

  toggleNode(gen: string) {
    return new CoxeterDynkinDiagram(this.labels, {
      ...this.nodeMarks,
      [gen]: this.nodeMarks[gen] === "x" ? "o" : "x",
    });
  }

  withoutGen(gen: string) {
    const existing = this.subdiagrams.get(gen);
    if (existing) return existing;

    const nodeMarks = { ...this.nodeMarks };
    delete nodeMarks[gen];
    const diagram = new CoxeterDynkinDiagram(this.labels, nodeMarks);
    this.subdiagrams.set(gen, diagram);
    return diagram;
  }

  mergeCoincidentMirrors() {
    const representatives = [...this.gens];
    for (const [i, a] of this.gens.entries()) {
      for (let j = i + 1; j < this.gens.length; j++) {
        const [num, den] = this.labels[a + this.gens[j]];
        if (num !== den) continue;
        const from = representatives[j];
        const to = representatives[i];
        for (const [k, representative] of representatives.entries()) {
          if (representative === from) representatives[k] = to;
        }
      }
    }
    if (new Set(representatives).size === this.gens.length) return this;

    const labels: Record<string, CoxeterLabel> = {};
    const marks: Record<string, NodeMark> = {};
    for (const [i, a] of this.gens.entries()) {
      const representative = representatives[i];
      if (marks[representative] !== "x")
        marks[representative] = this.nodeMarks[a];
      for (let j = i + 1; j < this.gens.length; j++) {
        const b = this.gens[j];
        const other = representatives[j];
        const label = this.labels[a + b];
        const ratio = label[0] / label[1];
        const pair = representative + other;
        const previous = labels[pair];
        if (
          (representative === other && ratio !== 1) ||
          (previous && previous[0] / previous[1] !== ratio)
        )
          throw new Error(`重なる鏡の角度条件が一致しません（${a} と ${b}）。`);
        labels[pair] = label;
        labels[other + representative] = label;
      }
    }
    return new CoxeterDynkinDiagram(labels, marks);
  }

  isVolumeless() {
    return (
      this.getDimension() !== this.gens.length ||
      Object.values(this.labels).some(([num, den]) => num === den)
    );
  }

  getDimension() {
    return this.getActiveGenerators().length;
  }

  getActiveGenerators(): readonly string[] {
    if (this.activeGenerators) return this.activeGenerators;

    const unvisited = new Set(this.gens);
    const active = new Set<string>();
    for (const gen of this.gens) {
      if (!unvisited.delete(gen)) continue;
      const component = [gen];
      let hasRingedNode = false;
      for (let i = 0; i < component.length; i++) {
        const node = component[i];
        hasRingedNode ||= this.nodeMarks[node] === "x";
        for (const neighbor of unvisited) {
          const [num, den] = this.labels[node + neighbor];
          if (num === 2 * den) continue;
          unvisited.delete(neighbor);
          component.push(neighbor);
        }
      }
      if (hasRingedNode) for (const node of component) active.add(node);
    }
    this.activeGenerators = this.gens.filter((gen) => active.has(gen));
    return this.activeGenerators;
  }
}
