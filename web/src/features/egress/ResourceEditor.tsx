import { Button, Group, Modal, Stack, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { type Schemas, fetchClient } from '@/shared/api/client';
import { JsonInput } from '@/shared/ui/JsonInput';

import { type Kind, refetchEgress } from './api';
import { NAME, NAME_ERROR, parseResourceBody, templateText } from './bodies';
import { EgressError } from './EgressError';
import { type ErrorInfo, errorInfo } from './errors';

const labels: Record<Kind, string> = {
  profiles: 'profile',
  rulesets: 'ruleset',
  'secret-sources': 'secret source',
};

const hints: Record<Kind, string> = {
  profiles:
    'kanata profile: rulesets (their order ranks inject rules), mode, hint. No secrets: machines assign Credentials.',
  rulesets:
    'kanata ruleset: slots, allow, deny, restrict, relay, inject, rewrite. Credentials point at <ruleset>.<slot>.',
  'secret-sources':
    'kanata secret source: type (env, file, grpc, aws-ssm, ...) and its keys. A source with an external broker stays grpc.',
};

interface Values {
  name: string;
  body: string;
}

// egress の資源を丸ごと書く (作成と置き換え)。シークレットの届く宛先が増えると towa は
// REACH_GROWTH で断るので、増える分を見せ、承知のうえで同じ本文を送り直せるようにする。
export function ResourceEditor({
  kind,
  existing,
  taken = [],
  onClose,
}: {
  kind: Kind;
  existing?: Schemas['EgressResource'];
  // ある資源の名前。PUT は同じ名前のものを黙って置き換えるので、作るときは断る。
  taken?: string[];
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<ErrorInfo>();
  // REACH_GROWTH で断られた本文。欄を変えたら送り直しを出さない (見ていない本文を承知させない)。
  const [refused, setRefused] = useState<Values>();
  const [pending, setPending] = useState(false);
  const form = useForm<Values>({
    initialValues: {
      name: existing?.name ?? '',
      body: existing?.body ? JSON.stringify(existing.body, null, 2) : templateText(kind),
    },
    validate: {
      name: (v) =>
        !NAME.test(v)
          ? NAME_ERROR
          : !existing && taken.includes(v)
            ? 'One has this name; edit it instead'
            : null,
      body: (v) => parseResourceBody(v).error ?? null,
    },
  });

  const confirmable =
    refused !== undefined && form.values.body === refused.body && form.values.name === refused.name;

  const put = async (values: Values, confirm: boolean) => {
    const parsed = parseResourceBody(values.body);
    if (!parsed.body) return;
    setPending(true);
    setError(undefined);
    const result = await fetchClient.PUT('/api/v1/egress/{kind}/{name}', {
      params: {
        path: { kind, name: values.name },
        query: confirm ? { confirm_reach_growth: true } : undefined,
      },
      body: parsed.body,
    });
    setPending(false);
    if (result.error || !result.response.ok) {
      const info = errorInfo(result.error);
      setError(info);
      setRefused(info.kind === 'REACH_GROWTH' ? values : undefined);
      return;
    }
    refetchEgress(queryClient);
    onClose();
  };

  return (
    <Modal
      opened
      onClose={onClose}
      title={existing ? `Edit ${labels[kind]} ${existing.name}` : `New ${labels[kind]}`}
      size="xl"
    >
      <form onSubmit={form.onSubmit((v) => void put(v, false))}>
        <Stack>
          <TextInput
            label="Name"
            disabled={existing !== undefined}
            {...form.getInputProps('name')}
          />
          <JsonInput
            label="Body"
            description={hints[kind]}
            minRows={10}
            {...form.getInputProps('body')}
          />
          {existing && existing.body === null && (
            <Text size="xs" c="dimmed">
              towa could not read the stored body; the editor starts from a template.
            </Text>
          )}
          {error && (
            <EgressError info={error}>
              {confirmable && (
                <Group justify="flex-end">
                  <Button
                    type="button"
                    color="yellow"
                    loading={pending}
                    onClick={() => void put(form.getValues(), true)}
                  >
                    Write anyway
                  </Button>
                </Group>
              )}
            </EgressError>
          )}
          <Group justify="flex-end">
            <Button type="button" variant="default" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              Save
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
