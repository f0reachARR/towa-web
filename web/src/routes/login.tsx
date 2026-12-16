import { createFileRoute, useRouter } from '@tanstack/react-router';

import { LoginPage } from '@/features/auth';

export const Route = createFileRoute('/login')({
  component: function Login() {
    const router = useRouter();
    const { queryClient } = Route.useRouteContext();
    return (
      <LoginPage
        onSignedIn={() => {
          queryClient.clear();
          void router.navigate({ to: '/' });
        }}
      />
    );
  },
});
