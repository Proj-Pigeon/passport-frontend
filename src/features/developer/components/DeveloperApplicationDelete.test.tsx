import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import {
  grantAccountRole,
  grantStepUp,
  seedDeveloperResource,
  seedUser,
  signIn,
} from '@/test/mocks/db';
import { mockDb } from '@/test/mocks/server';
import { renderRoute } from '@/test/render';

function signInDeveloper() {
  const account = seedUser(mockDb);
  signIn(mockDb, account, 'pwd');
  grantStepUp(mockDb);
  grantAccountRole(mockDb, account.id, ['developer']);
  return account;
}

describe('developer application deletion', () => {
  it('deletes a draft or disabled application after confirming its name and navigates back to the developer panel', async () => {
    const user = userEvent.setup();
    const account = signInDeveloper();
    seedDeveloperResource(mockDb, {
      id: 'apl_del_disabled',
      kind: 'application',
      display_name: 'Retired App',
      status: 'disabled',
      owner_user_id: account.id,
      configuration: { display_name: 'Retired App', application_type: 'spa' },
    });
    seedDeveloperResource(mockDb, {
      id: 'cli_del_child',
      kind: 'oauth',
      application_id: 'apl_del_disabled',
      display_name: 'Retired Client',
      status: 'disabled',
      configuration: { display_name: 'Retired Client', client_type: 'public' },
    });

    const { router } = renderRoute(['/account/developer/applications/apl_del_disabled/overview']);
    expect(await screen.findByRole('heading', { name: 'Retired App' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '删除应用' }));
    const dialog = await screen.findByRole('dialog');
    const confirmBtn = within(dialog).getByRole('button', { name: '删除应用' });
    expect(confirmBtn).toBeDisabled();

    const input = within(dialog).getByRole('textbox');
    await user.type(input, 'Retired App');
    expect(confirmBtn).toBeEnabled();

    await user.click(confirmBtn);
    await waitFor(() => expect(router.state.location.pathname).toBe('/account/developer'));
    expect(
      mockDb.developerResources.find((item) => item.id === 'apl_del_disabled'),
    ).toBeUndefined();
    expect(mockDb.developerResources.find((item) => item.id === 'cli_del_child')).toBeUndefined();
  });

  it('does not show the delete button for active applications', async () => {
    const account = signInDeveloper();
    seedDeveloperResource(mockDb, {
      id: 'apl_del_active',
      kind: 'application',
      display_name: 'Live App',
      status: 'active',
      owner_user_id: account.id,
      configuration: { display_name: 'Live App', application_type: 'web' },
    });

    renderRoute(['/account/developer/applications/apl_del_active/overview']);
    expect(await screen.findByRole('heading', { name: 'Live App' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '删除应用' })).not.toBeInTheDocument();
  });
});
