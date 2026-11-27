/** 元の配列順で、指定した要素数の組み合わせを列挙する。 */
export function getCombinations<T>(items: T[], count: number): T[][] {
  const result: T[][] = [];
  const stack: { path: T[]; start: number }[] = [{ path: [], start: 0 }];

  while (true) {
    const entry = stack.pop();
    if (!entry) return result;
    const { path, start } = entry;
    if (path.length === count) {
      result.push(path);
      continue;
    }
    for (let i = items.length - 1; i >= start; i--) {
      stack.push({ path: [...path, items[i]], start: i + 1 });
    }
  }
}
