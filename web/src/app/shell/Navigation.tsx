import { NavLink, Stack, Text, UnstyledButton } from '@mantine/core';
import { Link, useRouterState } from '@tanstack/react-router';

import type { NavItem } from '@/shared/feature';

import classes from './Navigation.module.css';

// Link が自分で付ける印 (active のクラス、aria-current) は、開いているそのページだけにする。
// どの項目を強調するかは activeItem が決める。
const EXACT = { exact: true } as const;

function href(item: NavItem, project: string | undefined): string {
  const to = String(item.to);
  return project ? to.replace('$project', encodeURIComponent(project)) : to;
}

const covers = (path: string, pathname: string) =>
  pathname === path || pathname.startsWith(`${path}/`);

// いま強調する項目：パスを含む項目のうち、いちばん長いもの (/projects/p/machines では Projects
// ではなく Machines)。
function activeItem(items: NavItem[], project: string | undefined, pathname: string) {
  return items
    .filter((item) => covers(href(item, project), pathname))
    .toSorted((a, b) => href(b, project).length - href(a, project).length)[0];
}

function useTarget(item: NavItem, items: NavItem[], project: string | undefined) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const active = activeItem(items, project, pathname) === item;
  return { active, params: project ? { project } : {} };
}

function SideItem({ item, items, project }: { item: NavItem; items: NavItem[]; project?: string }) {
  const { icon: Icon } = item;
  const { active, params } = useTarget(item, items, project);
  return (
    <NavLink
      component={Link}
      to={item.to}
      params={params as never}
      activeOptions={EXACT}
      label={item.label}
      leftSection={<Icon size={18} />}
      active={active}
    />
  );
}

export function SideNavigation({ items, project }: { items: NavItem[]; project?: string }) {
  return (
    <Stack gap={2}>
      {items.map((item) => (
        <SideItem key={item.label} item={item} items={items} project={project} />
      ))}
    </Stack>
  );
}

function BottomItem({
  item,
  items,
  project,
}: {
  item: NavItem;
  items: NavItem[];
  project?: string;
}) {
  const { icon: Icon } = item;
  const { active, params } = useTarget(item, items, project);
  return (
    <UnstyledButton
      component={Link}
      to={item.to}
      params={params as never}
      activeOptions={EXACT}
      className={classes.bottomItem}
      data-active={active || undefined}
    >
      <Icon size={22} />
      <Text size="xs" fw={active ? 600 : 400}>
        {item.label}
      </Text>
    </UnstyledButton>
  );
}

export function BottomNavigation({ items, project }: { items: NavItem[]; project?: string }) {
  return (
    <nav className={classes.bottom}>
      {items.map((item) => (
        <BottomItem key={item.label} item={item} items={items} project={project} />
      ))}
    </nav>
  );
}
