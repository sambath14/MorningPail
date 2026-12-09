import React from 'react';
import { Text, TextInput, TouchableOpacity } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../src/Hooks/Redux/Auth';
import cartReducer from '../src/Hooks/Redux/Cart';
import * as ApiClient from '../src/ApiClient/ApiClient';
import Login from '../src/Screens/Auth/Login';
import Home from '../src/Screens/Consumer/Home/Home';
import ProductDetails from '../src/Screens/Consumer/ProductDetails/ProductDetails';
import Subscriptions from '../src/Screens/Consumer/Subscriptions/Subscriptions';
import Notifications from '../src/Screens/Consumer/Notifications/Notifications';
import Cart from '../src/Screens/Consumer/Cart/Cart';
import Wallet from '../src/Screens/Consumer/Wallet/Wallet';
import Route from '../src/Screens/Rider/Route/Route';
import StopDetails from '../src/Screens/Rider/StopDetails/StopDetails';
import PhotoConfirm from '../src/Screens/Rider/PhotoConfirm/PhotoConfirm';
import { MMKVStorage } from '../src/Screens/Utils/Constants';

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
const mockReset = jest.fn();
let mockRouteParams: Record<string, unknown> = {};

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({
    navigate: mockNavigate,
    goBack: mockGoBack,
    reset: mockReset,
  }),
  useRoute: () => ({ params: mockRouteParams }),
  useFocusEffect: (cb: () => void) => {
    const ReactLib = require('react');
    ReactLib.useEffect(() => {
      cb();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
  },
  createNavigationContainerRef: () => ({
    isReady: () => false,
    reset: jest.fn(),
  }),
}));

const makeStore = (preloadedState?: object) =>
  configureStore({
    reducer: {
      auth: authReducer,
      cart: cartReducer,
    },
    ...(preloadedState ? { preloadedState } : {}),
  });

const getAllText = (tree: ReactTestRenderer.ReactTestRenderer): string =>
  tree.root
    .findAllByType(Text)
    .map(node => {
      const c = node.props.children;
      return Array.isArray(c) ? c.join('') : String(c ?? '');
    })
    .join(' | ');

describe('MorningPail screen regression suite', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    mockRouteParams = {};
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('Login renders and shows API 401 error without crashing or leaving screen', async () => {
    mockRouteParams = { role: 'customer' };
    const postSpy = jest.spyOn(ApiClient, 'post').mockRejectedValueOnce({
      response: { status: 401, data: { message: 'Invalid phone or OTP' } },
    });

    const store = makeStore();
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <Login />
        </Provider>,
      );
    });

    const textInputs = tree.root.findAllByType(TextInput);
    await act(async () => {
      textInputs[0].props.onChangeText('9999000011');
    });

    const buttons = tree.root.findAllByType(TouchableOpacity);
    const submitBtn = buttons[buttons.length - 1];
    await act(async () => {
      await submitBtn.props.onPress();
    });

    expect(postSpy).toHaveBeenCalled();
    expect(mockReset).not.toHaveBeenCalled();
    expect(getAllText(tree)).toContain('Invalid phone or OTP');
    await act(async () => {
      tree.unmount();
    });
  });

  it('Home shows ErrorState on 500 failure', async () => {
    jest.spyOn(ApiClient, 'get').mockRejectedValue({
      response: { status: 500, data: { message: 'Internal Server Error' } },
    });

    const store = makeStore();
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <Home />
        </Provider>,
      );
    });

    expect(getAllText(tree)).toContain('Internal Server Error');
    await act(async () => {
      tree.unmount();
    });
  });

  it('ProductDetails handles undefined route params safely without crashing', async () => {
    mockRouteParams = {};
    const store = makeStore();
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <ProductDetails />
        </Provider>,
      );
    });

    expect(getAllText(tree)).toContain('Product details could not be loaded.');
    await act(async () => {
      tree.unmount();
    });
  });

  it('Subscriptions shows EmptyState when API returns empty array and ErrorState on 404', async () => {
    jest.spyOn(ApiClient, 'get').mockResolvedValueOnce([]);
    jest.spyOn(ApiClient, 'get').mockResolvedValueOnce({ month: '2026-12', days: [] });
    const store = makeStore();
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <Subscriptions />
        </Provider>,
      );
    });
    expect(getAllText(tree)).toContain('No active subscriptions');
    await act(async () => {
      tree.unmount();
    });

    jest.spyOn(ApiClient, 'get').mockRejectedValueOnce({
      response: { status: 404, data: { message: 'Subscriptions not found' } },
    });
    jest.spyOn(ApiClient, 'get').mockResolvedValueOnce({ month: '2026-12', days: [] });
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <Subscriptions />
        </Provider>,
      );
    });
    expect(getAllText(tree)).toContain('Subscriptions not found');
    await act(async () => {
      tree.unmount();
    });
  });

  it('Notifications shows EmptyState when getList returns empty', async () => {
    jest.spyOn(ApiClient, 'getList').mockResolvedValueOnce({
      items: [],
      page: 1,
      limit: 20,
      total: 0,
    });
    const store = makeStore();
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <Notifications />
        </Provider>,
      );
    });
    expect(getAllText(tree)).toContain('No notifications yet');
    await act(async () => {
      tree.unmount();
    });
  });

  it('Cart renders EmptyState when empty and Wallet renders balance', async () => {
    jest.spyOn(ApiClient, 'get').mockResolvedValue({
      balancePaise: 89600,
      reservedPaise: 0,
      availablePaise: 89600,
      updatedAt: '2026-12-09T11:50:12.345Z',
      lowBalance: { isLow: false, coveredDays: 14, suggestedAmountPaise: 0 },
    });
    jest.spyOn(ApiClient, 'getList').mockResolvedValue({
      items: [],
      page: 1,
      limit: 20,
      total: 0,
    });
    const store = makeStore({
      auth: {
        token: 't',
        role: 'customer',
        user: {
          id: '1',
          role: 'customer',
          name: 'Ananya',
          phone: '9999000011',
          email: null,
          address: null,
          lat: null,
          lng: null,
          deliveryInstructions: null,
          locationConfirmed: false,
        },
      },
      cart: { items: [], offerCode: null },
    });

    let cartTree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      cartTree = ReactTestRenderer.create(
        <Provider store={store}>
          <Cart />
        </Provider>,
      );
    });
    expect(getAllText(cartTree)).toContain('Your cart is empty');
    await act(async () => {
      cartTree.unmount();
    });

    let walletTree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      walletTree = ReactTestRenderer.create(
        <Provider store={store}>
          <Wallet />
        </Provider>,
      );
    });
    expect(getAllText(walletTree)).toContain('Available Balance');
    await act(async () => {
      walletTree.unmount();
    });
  });

  it('Rider Route, StopDetails, and PhotoConfirm render safely with missing params', async () => {
    MMKVStorage.set('rider_location_prompted', true);
    jest.spyOn(ApiClient, 'get').mockResolvedValue({
      date: '2026-12-09',
      lockoutTime: '07:00',
      serverTime: '2026-12-09T06:10:00+05:30',
      loadSummary: [],
      stops: [],
    });

    const store = makeStore();
    let routeTree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      routeTree = ReactTestRenderer.create(
        <Provider store={store}>
          <Route />
        </Provider>,
      );
    });
    expect(getAllText(routeTree)).toContain('Rider Route');
    await act(async () => {
      routeTree.unmount();
    });

    mockRouteParams = {};
    let stopTree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      stopTree = ReactTestRenderer.create(
        <Provider store={store}>
          <StopDetails />
        </Provider>,
      );
    });
    expect(getAllText(stopTree)).toContain('Missing stop ID');
    await act(async () => {
      stopTree.unmount();
    });

    let photoTree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      photoTree = ReactTestRenderer.create(
        <Provider store={store}>
          <PhotoConfirm />
        </Provider>,
      );
    });
    expect(getAllText(photoTree)).toContain('Confirm Delivery Proof');
    await act(async () => {
      photoTree.unmount();
    });
  });
});
