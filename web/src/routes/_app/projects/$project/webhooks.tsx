import { createFileRoute } from '@tanstack/react-router';

import { WebhooksPage } from '@/features/webhooks';

export const Route = createFileRoute('/_app/projects/$project/webhooks')({
  component: function Page() {
    const { project } = Route.useParams();
    return <WebhooksPage key={project} project={project} />;
  },
});
