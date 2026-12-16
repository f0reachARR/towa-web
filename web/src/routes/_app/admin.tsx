import { createFileRoute } from '@tanstack/react-router';

import { AdminPage } from '@/features/admin';

export const Route = createFileRoute('/_app/admin')({
  component: function Page() {
    return <AdminPage />;
  },
});
