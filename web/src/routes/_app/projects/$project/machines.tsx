import { createFileRoute } from '@tanstack/react-router';

import { MachinesPage } from '@/features/machines';

export const Route = createFileRoute('/_app/projects/$project/machines')({
  component: function Page() {
    const { project } = Route.useParams();
    return <MachinesPage key={project} project={project} />;
  },
});
