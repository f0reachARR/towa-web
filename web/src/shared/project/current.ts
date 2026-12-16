// 選んでいる Project。URL の `$project` が正で、最後に開いたものを覚えておき、Project を含まない
// 画面 (イベント、egress など) からナビゲーションで戻れるようにする。
import { useParams } from '@tanstack/react-router';

const KEY = 'towa-web.project';

export function rememberProject(project: string): void {
  try {
    localStorage.setItem(KEY, project);
  } catch {
    // 保存できなくても困らない。
  }
}

export function lastProject(): string | undefined {
  try {
    return localStorage.getItem(KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

export function useCurrentProject(): string | undefined {
  const params = useParams({ strict: false }) as { project?: string };
  return params.project ?? lastProject();
}
