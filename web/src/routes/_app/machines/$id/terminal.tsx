import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';

import { machineQuery } from '@/features/machines';
import { TerminalPage } from '@/features/terminal';

export const Route = createFileRoute('/_app/machines/$id/terminal')({
  staticData: { wide: true },
  component: function Page() {
    const { id } = Route.useParams();
    const machine = useQuery(machineQuery(id));
    return <TerminalPage key={id} machine={id} title={machine.data?.name ?? id} />;
  },
});
