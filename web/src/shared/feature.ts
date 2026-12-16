// 機能 (features/<機能>) が枠に申告するもの。枠はこれを集めて、ナビゲーションと出来事の受け口を組む。
import type { QueryClient } from '@tanstack/react-query';
import type { LinkProps } from '@tanstack/react-router';
import type { ComponentType } from 'react';

export interface FeatureContext {
  queryClient: QueryClient;
}

// 出来事の処理。鍵は出来事の種類の接頭辞 (`machine.` なら machine.created などすべて)。
// `resync` は、つながったときと取りこぼしたときに呼ぶので、出来事を見ずに読み直す。
export type EventHandler = (data: unknown, context: FeatureContext) => void;

export interface NavItem {
  // Project の下の画面は、選んでいる Project の ID を入れて開く。
  to: LinkProps['to'];
  label: string;
  icon: ComponentType<{ size?: number }>;
  // 選んでいる Project がなければ出さない。
  needsProject?: boolean;
  // 並びの順 (小さいほど前)。省くと機能の順のまま、ほかの項目のあとに置く。
  order?: number;
}

export interface Feature {
  name: string;
  nav?: NavItem[];
  events?: Record<string, EventHandler>;
}
