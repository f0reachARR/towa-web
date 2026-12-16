// Mantine の Anchor と Button を TanStack Router のリンクにしたもの。`component={Link}` で渡すと
// ルートの引数 (params) の型が失われるので、createLink で包む。
import { Anchor, type AnchorProps, Button, type ButtonProps } from '@mantine/core';
import { createLink } from '@tanstack/react-router';
import { type AnchorHTMLAttributes, forwardRef } from 'react';

type AnchorAttrs = AnchorHTMLAttributes<HTMLAnchorElement>;

const MantineAnchor = forwardRef<HTMLAnchorElement, AnchorProps & AnchorAttrs>((props, ref) => (
  <Anchor component="a" ref={ref} {...props} />
));
MantineAnchor.displayName = 'MantineAnchor';

const MantineButton = forwardRef<HTMLAnchorElement, ButtonProps & AnchorAttrs>((props, ref) => (
  <Button component="a" ref={ref} {...props} />
));
MantineButton.displayName = 'MantineButton';

export const AnchorLink = createLink(MantineAnchor);
export const ButtonLink = createLink(MantineButton);
