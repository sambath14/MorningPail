import React from 'react';
import { AppState } from 'react-native';
import Geolocation from '@react-native-community/geolocation';
import NetInfo from '@react-native-community/netinfo';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../src/Hooks/Redux/Auth';
import cartReducer from '../src/Hooks/Redux/Cart';
import * as ApiClient from '../src/ApiClient/ApiClient';
import { useOfflineSync } from '../src/Hooks/OfflineQueue';
import Home from '../src/Screens/Consumer/Home/Home';
import Subscriptions from '../src/Screens/Consumer/Subscriptions/Subscriptions';
import Notifications from '../src/Screens/Consumer/Notifications/Notifications';
import Route from '../src/Screens/Rider/Route/Route';
import StopDetails from '../src/Screens/Rider/StopDetails/StopDetails';
import { MMKVStorage } from '../src/Screens/Utils/Constants';

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
    reset: jest.fn(),
  }),
  useRoute: () => ({ params: { stopId: 'stop_1' } }),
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

const makeStore = () =>
  configureStore({
    reducer: { auth: authReducer, cart: cartReducer },
  });

describe('Infinite-loop & location-leak regression tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('Home fetches each endpoint strictly once on mount without looping', async () => {
    const getSpy = jest.spyOn(ApiClient, 'get').mockResolvedValue([]);
    const store = makeStore();

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <Home />
        </Provider>,
      );
    });

    // 5 parallel calls on mount: products, offers, streak, wallet, settings
    expect(getSpy).toHaveBeenCalledTimes(5);
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    expect(getSpy).toHaveBeenCalledTimes(5);

    await act(async () => {
      tree.unmount();
    });
  });

  it('Subscriptions and Notifications fetch once on mount and do not loop on 500 error', async () => {
    const getSpy = jest.spyOn(ApiClient, 'get').mockRejectedValue({
      response: { status: 500, data: { message: 'Server error' } },
    });
    const getListSpy = jest.spyOn(ApiClient, 'getList').mockRejectedValue({
      response: { status: 500, data: { message: 'Notifications error' } },
    });

    const store = makeStore();
    let subTree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      subTree = ReactTestRenderer.create(
        <Provider store={store}>
          <Subscriptions />
        </Provider>,
      );
    });
    expect(getSpy).toHaveBeenCalledTimes(2);
    await act(async () => {
      subTree.unmount();
    });

    let notifTree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      notifTree = ReactTestRenderer.create(
        <Provider store={store}>
          <Notifications />
        </Provider>,
      );
    });
    expect(getListSpy).toHaveBeenCalledTimes(1);
    await act(async () => {
      notifTree.unmount();
    });
  });

  it('Rider Route and StopDetails do NOT poll geolocation on mount and fetch route once', async () => {
    MMKVStorage.set('rider_location_prompted', true);
    const getSpy = jest.spyOn(ApiClient, 'get').mockResolvedValue({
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

    // Only /time + /rider/route once on mount, zero geolocation polling
    expect(getSpy).toHaveBeenCalledTimes(2);
    expect(Geolocation.getCurrentPosition).not.toHaveBeenCalled();

    await act(async () => {
      routeTree.unmount();
    });

    getSpy.mockClear();
    let stopTree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      stopTree = ReactTestRenderer.create(
        <Provider store={store}>
          <StopDetails />
        </Provider>,
      );
    });
    expect(getSpy).toHaveBeenCalledTimes(1);
    expect(Geolocation.getCurrentPosition).not.toHaveBeenCalled();

    await act(async () => {
      stopTree.unmount();
    });
  });

  it('useOfflineSync registers listeners once and cleans up on unmount', async () => {
    const netUnsub = jest.fn();
    const appRemove = jest.fn();
    jest
      .spyOn(NetInfo, 'addEventListener')
      .mockReturnValue(netUnsub as unknown as () => void);
    jest
      .spyOn(AppState, 'addEventListener')
      .mockReturnValue({ remove: appRemove } as unknown as ReturnType<
        typeof AppState.addEventListener
      >);

    const Probe: React.FC = () => {
      useOfflineSync(async () => ({
        result: 'accepted',
        reason: null,
        stopStatus: 'delivered',
      }));
      return null;
    };

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(<Probe />);
    });

    expect(NetInfo.addEventListener).toHaveBeenCalledTimes(1);
    expect(AppState.addEventListener).toHaveBeenCalledTimes(1);

    await act(async () => {
      tree.unmount();
    });

    expect(netUnsub).toHaveBeenCalledTimes(1);
    expect(appRemove).toHaveBeenCalledTimes(1);
  });
});
