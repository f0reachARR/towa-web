import { createFileRoute } from '@tanstack/react-router';

import { ProjectSettingsPage } from '@/features/projects';

export const Route = createFileRoute('/_app/projects/$project/settings')({
  component: function Page() {
    const { project } = Route.useParams();
    return <ProjectSettingsPage key={project} project={project} />;
  },
});
