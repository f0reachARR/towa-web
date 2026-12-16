import { createFileRoute, redirect } from '@tanstack/react-router';

import { lastProject } from '@/shared/project/current';

// 最後に開いた Project のマシンへ。なければ Project の一覧へ。
export const Route = createFileRoute('/_app/')({
  beforeLoad: () => {
    const project = lastProject();
    throw project
      ? redirect({ to: '/projects/$project/machines', params: { project } })
      : redirect({ to: '/projects' });
  },
});
