import React from 'react';
import { Alert, Text, TextInput, TouchableOpacity } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../src/Hooks/Redux/Auth';
import cartReducer from '../src/Hooks/Redux/Cart';
import * as ApiClient from '../src/ApiClient/ApiClient';
import { ENDPOINTS } from '../src/ApiClient/Constants';
import Notifications from '../src/Screens/Consumer/Notifications/Notifications';
import Profile from '../src/Screens/Consumer/Profile/Profile';

const mockGoBack = jest.fn();

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ goBack: mockGoBack, navigate: jest.fn(), reset: jest.fn() }),
  createNavigationContainerRef: () => ({
    isReady: () => false,
    navigate: jest.fn(),
    reset: jest.fn(),
  }),
}));

const makeStore = () =>
  configureStore({
    reducer: {
      auth: authReducer,
      cart: cartReducer,
    },
  });

const getAllText = (tree: ReactTestRenderer.ReactTestRenderer): string =>
  tree.root
    .findAllByType(Text)
    .map(node => {
      const children = node.props.children;
      return Array.isArray(children) ? children.join('') : String(children ?? '');
    })
    .join(' | ');

const renderScreen = async (screen: React.ReactElement) => {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <Provider store={makeStore()}>{screen}</Provider>,
    );
  });
  return tree;
};

const findButton = (
  tree: ReactTestRenderer.ReactTestRenderer,
  label: string,
) =>
  tree.root.findAllByType(TouchableOpacity).find(button =>
    button
      .findAllByType(Text)
      .some(text => String(text.props.children ?? '').includes(label)),
  );

describe('Profile and notifications regression coverage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('normalizes wrapped profile and nested address data with one fetch', async () => {
    jest.spyOn(ApiClient, 'get').mockResolvedValue({
      data: {
        profile: {
          id: 'customer-1',
          name: 'Ananya',
          phone: '9999000011',
          email: 'ananya@example.com',
          addresses: [
            { line1: 'Old Address', city: 'Mysuru', isDefault: false },
            {
              line1: '12 Park Road',
              line2: 'Floor 2',
              landmark: 'Near the park',
              city: 'Bengaluru',
              pincode: '560001',
              isDefault: true,
            },
          ],
          coordinates: { lat: 12.97, lng: 77.59 },
        },
      },
    });

    const tree = await renderScreen(<Profile />);

    expect(ApiClient.get).toHaveBeenCalledTimes(1);
    expect(ApiClient.get).toHaveBeenCalledWith(ENDPOINTS.CUSTOMER_PROFILE);
    expect(getAllText(tree)).toContain('Ananya');
    expect(getAllText(tree)).toContain('9999000011');
    expect(getAllText(tree)).toContain('ananya@example.com');
    const inputs = tree.root.findAllByType(TextInput);
    expect(inputs[1]?.props.value).toBe(
      '12 Park Road, Floor 2, Near the park, Bengaluru, 560001',
    );
    expect(inputs.every(input => typeof input.props.value === 'string')).toBe(
      true,
    );
    await act(async () => tree.unmount());
  });

  it.each([null, undefined, {}])(
    'renders safe empty profile form for missing API data: %p',
    async payload => {
      jest.spyOn(ApiClient, 'get').mockResolvedValue(payload as never);
      const tree = await renderScreen(<Profile />);

      expect(getAllText(tree)).toContain('Profile & Address');
      expect(tree.root.findAllByType(TextInput).every(input =>
        typeof input.props.value === 'string',
      )).toBe(true);
      expect(ApiClient.get).toHaveBeenCalledTimes(1);
      await act(async () => tree.unmount());
    },
  );

  it('shows profile loading before an empty or fallback form', async () => {
    let resolveResponse!: (response: unknown) => void;
    jest.spyOn(ApiClient, 'get').mockImplementation(
      () =>
        new Promise(resolve => {
          resolveResponse = resolve;
        }) as never,
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={makeStore()}>
          <Profile />
        </Provider>,
      );
    });

    expect(getAllText(tree)).toContain('Loading profile...');
    await act(async () => resolveResponse(null));
    expect(getAllText(tree)).toContain('Profile & Address');
    await act(async () => tree.unmount());
  });

  it.each([400, 404, 500])(
    'shows profile load error for API %i without crashing',
    async status => {
      jest.spyOn(ApiClient, 'get').mockRejectedValue({
        response: { status, data: { message: `Profile unavailable ${status}` } },
      });
      const tree = await renderScreen(<Profile />);

      expect(getAllText(tree)).toContain(`Profile unavailable ${status}`);
      expect(ApiClient.get).toHaveBeenCalledTimes(1);
      await act(async () => tree.unmount());
    },
  );

  it('shows a save alert and stays on profile when update fails', async () => {
    jest.spyOn(ApiClient, 'get').mockResolvedValue({ name: 'Ananya' });
    jest.spyOn(ApiClient, 'patch').mockRejectedValue({
      response: { status: 500, data: { message: 'Profile save failed' } },
    });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const tree = await renderScreen(<Profile />);
    const saveButton = findButton(tree, 'Save Changes');

    await act(async () => {
      await saveButton?.props.onPress();
    });

    expect(alert).toHaveBeenCalledWith('Save failed', 'Profile save failed');
    expect(getAllText(tree)).toContain('Profile & Address');
    await act(async () => tree.unmount());
  });

  it('saves exact profile fields and refreshes the form from the response', async () => {
    jest.spyOn(ApiClient, 'get').mockResolvedValue({
      name: 'Ananya',
      phone: '9999000011',
      address: 'Old address',
      deliveryInstructions: 'Ring bell',
      lat: null,
      lng: null,
    });
    const patch = jest.spyOn(ApiClient, 'patch').mockResolvedValue({
      profile: {
        name: 'Ananya Updated',
        address: 'New address',
        deliveryInstructions: 'Leave at door',
        lat: 12.97,
        lng: 77.59,
      },
    });
    const tree = await renderScreen(<Profile />);
    const inputs = tree.root.findAllByType(TextInput);

    await act(async () => {
      inputs[0]?.props.onChangeText('Ananya Updated');
      inputs[1]?.props.onChangeText('New address');
      inputs[2]?.props.onChangeText('Leave at door');
    });
    const saveButton = findButton(tree, 'Save Changes');
    await act(async () => {
      await saveButton?.props.onPress();
    });

    expect(patch).toHaveBeenCalledWith(
      ENDPOINTS.CUSTOMER_PROFILE,
      {
        name: 'Ananya Updated',
        address: 'New address',
        deliveryInstructions: 'Leave at door',
      },
    );
    expect(tree.root.findAllByType(TextInput).map(input => input.props.value))
      .toEqual(['Ananya Updated', 'New address', 'Leave at door']);
    await act(async () => tree.unmount());
  });

  it('normalizes wrapped notifications and invalid timestamps with one fetch', async () => {
    jest.spyOn(ApiClient, 'get').mockResolvedValue({
      data: {
        notifications: [
          {
            id: 'notice-1',
            title: 'Delivery update',
            message: 'Your order is on its way',
            type: 'delivery',
            isRead: false,
            createdAt: 'not-a-date',
            data: null,
          },
        ],
      },
    });
    jest.spyOn(ApiClient, 'post').mockResolvedValue(undefined);

    const tree = await renderScreen(<Notifications />);

    expect(ApiClient.get).toHaveBeenCalledTimes(1);
    expect(ApiClient.get).toHaveBeenCalledWith(ENDPOINTS.CUSTOMER_NOTIFICATIONS);
    expect(getAllText(tree)).toContain('Delivery update');
    expect(getAllText(tree)).toContain('Your order is on its way');
    expect(getAllText(tree)).toContain('Date unavailable');
    await act(async () => tree.unmount());
  });

  it.each([null, undefined, {}, { data: null }, { notifications: null }])(
    'shows empty notifications for non-array or missing payload: %p',
    async payload => {
      jest.spyOn(ApiClient, 'get').mockResolvedValue(payload as never);
      const tree = await renderScreen(<Notifications />);

      expect(getAllText(tree)).toContain('No notifications yet');
      expect(ApiClient.get).toHaveBeenCalledTimes(1);
      await act(async () => tree.unmount());
    },
  );

  it('shows loading before deciding that notifications are empty', async () => {
    let resolveResponse!: (response: unknown) => void;
    jest.spyOn(ApiClient, 'get').mockImplementation(
      () =>
        new Promise(resolve => {
          resolveResponse = resolve;
        }) as never,
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={makeStore()}>
          <Notifications />
        </Provider>,
      );
    });

    expect(getAllText(tree)).toContain('Loading notifications...');
    expect(getAllText(tree)).not.toContain('No notifications yet');
    await act(async () => resolveResponse(null));
    expect(getAllText(tree)).toContain('No notifications yet');
    await act(async () => tree.unmount());
  });

  it.each([400, 404, 500])(
    'shows notification load error for API %i without crashing',
    async status => {
      jest.spyOn(ApiClient, 'get').mockRejectedValue({
        response: {
          status,
          data: { message: `Notifications unavailable ${status}` },
        },
      });
      const tree = await renderScreen(<Notifications />);

      expect(getAllText(tree)).toContain(`Notifications unavailable ${status}`);
      expect(ApiClient.get).toHaveBeenCalledTimes(1);
      await act(async () => tree.unmount());
    },
  );

  it('alerts on mark-as-read failure and on a missing notification ID', async () => {
    jest.spyOn(ApiClient, 'get').mockResolvedValue({
      notifications: [
        { id: 'notice-1', title: 'Unread' },
        { title: 'No ID' },
      ],
    });
    jest.spyOn(ApiClient, 'post').mockRejectedValue({
      response: { status: 500, data: { message: 'Could not mark read' } },
    });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const tree = await renderScreen(<Notifications />);
    const buttons = tree.root.findAllByType(TouchableOpacity);
    const markReadButtons = buttons.filter(button =>
      button.findAllByType(Text).some(text =>
        String(text.props.children ?? '').includes('Mark as read'),
      ),
    );

    await act(async () => {
      await markReadButtons[0]?.props.onPress();
    });
    expect(alert).toHaveBeenCalledWith(
      'Unable to mark notification',
      'Could not mark read',
    );

    await act(async () => {
      await markReadButtons[1]?.props.onPress();
    });
    expect(alert).toHaveBeenCalledWith(
      'Unable to mark notification',
      'Notification ID is missing.',
    );
    await act(async () => tree.unmount());
  });

  it('alerts when mark-all-read fails', async () => {
    jest.spyOn(ApiClient, 'get').mockResolvedValue({
      notifications: [{ id: 'notice-1', title: 'Unread', read: false }],
    });
    jest.spyOn(ApiClient, 'post').mockRejectedValue({
      response: { status: 400, data: { message: 'Could not mark all read' } },
    });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const tree = await renderScreen(<Notifications />);
    const markAllButton = findButton(tree, 'Mark all read');

    await act(async () => {
      await markAllButton?.props.onPress();
    });

    expect(ApiClient.post).toHaveBeenCalledWith(
      ENDPOINTS.CUSTOMER_NOTIFICATIONS_READ,
      {},
    );
    expect(alert).toHaveBeenCalledWith(
      'Unable to mark notifications',
      'Could not mark all read',
    );
    await act(async () => tree.unmount());
  });
});
