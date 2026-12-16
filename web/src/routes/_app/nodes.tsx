import { createFileRoute } from '@tanstack/react-router';

import { NodesPage } from '@/features/nodes';

export const Route = createFileRoute('/_app/nodes')({
  component: function Page() {
    return <NodesPage />;
  },
});
