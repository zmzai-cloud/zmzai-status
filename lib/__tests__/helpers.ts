/** 测试辅助：目标名列表。 */
export function summarizeTargets(targets: Array<{ name: string }>): string[] {
  return targets.map((t) => t.name);
}
