import { createFileRoute } from '@tanstack/react-router';

import { MachineEgressSection } from '@/features/machine-egress';
import { type Machine, MachinePage } from '@/features/machines';

// マシンの画面に、ほかの機能の欄を差し込む。
const sections = (m: Machine) => <MachineEgressSection machine={m} />;

export const Route = createFileRoute('/_app/machines/$id/')({
  component: function Page() {
    const { id } = Route.useParams();
    // マシンを替えたら作り直す (書きかけの欄を別のマシンに持ち越さない)。
    return <MachinePage key={id} id={id} sections={sections} />;
  },
});
