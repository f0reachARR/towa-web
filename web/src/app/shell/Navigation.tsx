import { Menu, NavLink, Stack, Text, UnstyledButton } from '@mantine/core';
import { IconDots } from '@tabler/icons-react';
import { Link, useNavigate, useRouterState } from '@tanstack/react-router';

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

// スマートフォンの幅の下に並べる項目の数。残りは「More」のメニューに入れる (幅 390px に収まる数)。
const BOTTOM_ITEMS = 4;

function MoreItem({ items, all, project }: { items: NavItem[]; all: NavItem[]; project?: string }) {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  // 強調するのは、いま強調される項目がメニューの中にあるときだけ。
  const current = activeItem(all, project, pathname);
  const active = current !== undefined && items.includes(current);
  return (
    <Menu position="top-end" withinPortal>
      <Menu.Target>
        <UnstyledButton className={classes.bottomItem} data-active={active || undefined}>
          <IconDots size={22} />
          <Text size="xs" fw={active ? 600 : 400}>
            More
          </Text>
        </UnstyledButton>
      </Menu.Target>
      <Menu.Dropdown>
        {items.map((item) => {
          const { icon: Icon } = item;
          return (
            <Menu.Item
              key={item.label}
              leftSection={<Icon size={16} />}
              onClick={() =>
                void navigate({ to: item.to, params: (project ? { project } : {}) as never })
              }
            >
              {item.label}
            </Menu.Item>
          );
        })}
      </Menu.Dropdown>
    </Menu>
  );
}

export function BottomNavigation({ items, project }: { items: NavItem[]; project?: string }) {
  const shown = items.length > BOTTOM_ITEMS + 1 ? items.slice(0, BOTTOM_ITEMS) : items;
  const rest = items.slice(shown.length);
  return (
    <nav className={classes.bottom}>
      {shown.map((item) => (
        <BottomItem key={item.label} item={item} items={items} project={project} />
      ))}
      {rest.length > 0 && <MoreItem items={rest} all={items} project={project} />}
    </nav>
  );
}
