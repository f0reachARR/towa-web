import { createFileRoute } from '@tanstack/react-router';

import { OperationsPage } from '@/features/operations';

export const Route = createFileRoute('/_app/projects/$project/operations')({
  component: function Page() {
    const { project } = Route.useParams();
    return <OperationsPage key={project} project={project} />;
  },
});
