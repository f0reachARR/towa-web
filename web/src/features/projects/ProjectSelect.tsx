import { Select } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';

import { projectsQuery } from './api';

// 枠の上の Project の選択。選ぶと、その Project のマシンの一覧を開く。
export function ProjectSelect({ current }: { current?: string }) {
  const { data } = useQuery(projectsQuery());
  const navigate = useNavigate();
  const options = (data?.projects ?? []).map((p) => ({ value: p.id, label: p.name }));
  return (
    <Select
      size="xs"
      w={180}
      placeholder="Project"
      aria-label="Project"
      data={options}
      value={options.some((o) => o.value === current) ? current : null}
      allowDeselect={false}
      searchable
      onChange={(project) => {
        if (project) void navigate({ to: '/projects/$project/machines', params: { project } });
      }}
    />
  );
}
