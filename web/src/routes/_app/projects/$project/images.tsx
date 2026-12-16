import { createFileRoute } from '@tanstack/react-router';

import { ImagesPage } from '@/features/images';

export const Route = createFileRoute('/_app/projects/$project/images')({
  component: function Page() {
    const { project } = Route.useParams();
    return <ImagesPage key={project} project={project} />;
  },
});
