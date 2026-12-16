import {
  Badge,
  Box,
  Group,
  Menu,
  AppShell as MantineAppShell,
  Text,
  Tooltip,
  UnstyledButton,
} from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { IconChevronDown, IconLogout } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Outlet, useMatches } from '@tanstack/react-router';
import { useEffect } from 'react';

import { sessionQuery, signOut } from '@/features/auth';
import { ProjectSelect } from '@/features/projects';
import type { LiveState } from '@/shared/events';
import { rememberProject, useCurrentProject } from '@/shared/project/current';

import { useFeatureEvents } from '../events';
import { navItems } from '../features';
import { BottomNavigation, SideNavigation } from './Navigation';

const liveLabel: Record<LiveState, { color: string; text: string; hint: string }> = {
  live: { color: 'teal', text: 'Live', hint: 'Changes appear as towa reports them' },
  connecting: { color: 'yellow', text: 'Connecting', hint: 'Connecting for live updates' },
  offline: { color: 'gray', text: 'Offline', hint: 'Live updates stopped; retrying' },
};

// ログインしたあとの枠。広い画面では左に、スマートフォンの幅では下にナビゲーションを置く。
export function AppShell() {
  const session = useQuery(sessionQuery());
  const live = useFeatureEvents();
  const project = useCurrentProject();
  const wide = useMatches({ select: (matches) => matches.some((m) => m.staticData.wide) });

  useEffect(() => {
    if (project) rememberProject(project);
  }, [project]);

  const narrow = useMediaQuery('(max-width: 47.99em)') ?? true;
  const items = navItems.filter((item) => !item.needsProject || project);
  const state = liveLabel[live];
  const who = session.data?.holder ?? '';
  return (
    <MantineAppShell
      header={{ height: 56 }}
      navbar={narrow ? undefined : { width: 220, breakpoint: 'sm' }}
      footer={narrow ? { height: 60 } : undefined}
      padding="md"
    >
      <MantineAppShell.Header>
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Group gap="sm" wrap="nowrap">
            <img src="/icon.svg" alt="" width={28} height={28} />
            <Text fw={700} size="lg" visibleFrom="xs">
              towa
            </Text>
            <ProjectSelect current={project} />
            <Tooltip label={state.hint}>
              <Badge variant="dot" color={state.color} size="sm" visibleFrom="sm">
                {state.text}
              </Badge>
            </Tooltip>
          </Group>
          <Menu position="bottom-end" withinPortal>
            <Menu.Target>
              <UnstyledButton>
                <Group gap={4} wrap="nowrap">
                  <Text size="sm" fw={500} truncate maw={160} visibleFrom="sm">
                    {who}
                  </Text>
                  {session.data?.operator && (
                    <Badge size="xs" variant="light" visibleFrom="sm">
                      operator
                    </Badge>
                  )}
                  <IconChevronDown size={14} />
                </Group>
              </UnstyledButton>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Label>{who}</Menu.Label>
              <Menu.Label>Token {session.data?.token}</Menu.Label>
              <Menu.Item leftSection={<IconLogout size={16} />} onClick={() => void signOut()}>
                Sign out
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Group>
      </MantineAppShell.Header>

      {!narrow && (
        <MantineAppShell.Navbar p="xs">
          <SideNavigation items={items} project={project} />
        </MantineAppShell.Navbar>
      )}

      <MantineAppShell.Main>
        <Box maw={wide ? undefined : 960} mx="auto">
          <Outlet />
        </Box>
      </MantineAppShell.Main>

      {narrow && (
        <MantineAppShell.Footer>
          <BottomNavigation items={items} project={project} />
        </MantineAppShell.Footer>
      )}
    </MantineAppShell>
  );
}
