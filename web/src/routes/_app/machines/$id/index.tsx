import { createFileRoute } from '@tanstack/react-router';

import { MachinePage } from '@/features/machines';

export const Route = createFileRoute('/_app/machines/$id/')({
  component: function Page() {
    const { id } = Route.useParams();
    return <MachinePage id={id} />;
  },
});
