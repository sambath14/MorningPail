import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import NetInfo from '@react-native-community/netinfo';
import Icon from '../../../Components/Icon/Icon';
import { useDispatch } from 'react-redux';
import { extractErrorMessage, get } from '../../../ApiClient/ApiClient';
import {
  AppSettings,
  HomeOffer,
  Product,
  StreakResponse,
  WalletResponse,
} from '../../../ApiClient/ApiTypes';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import EmptyState from '../../../Components/EmptyState/EmptyState';
import ErrorState from '../../../Components/ErrorState/ErrorState';
import Header from '../../../Components/Header/Header';
import Loader from '../../../Components/Loader/Loader';
import ProductCard from '../../../Components/ProductCard/ProductCard';
import { addToCart } from '../../../Hooks/Redux/Cart';
import { Fonts, LightTheme } from '../../Utils/ColorFonts';
import { HS, MS, Toast, VS } from '../../Utils/Constants';
import { formatRupeesFromPaise } from '../../Utils/Pricing';
import { RootStackParamList } from '../../Utils/Types';

const Home: React.FC = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const dispatch = useDispatch();

  const [products, setProducts] = useState<Product[] | null>(null);
  const [offers, setOffers] = useState<HomeOffer[] | null>(null);
  const [streak, setStreak] = useState<StreakResponse | null>(null);
  const [wallet, setWallet] = useState<WalletResponse | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    const unsub = NetInfo.addEventListener(state => {
      if (isMountedRef.current) {
        setIsOnline(
          Boolean(state.isConnected && state.isInternetReachable !== false),
        );
      }
    });
    return () => {
      isMountedRef.current = false;
      unsub();
    };
  }, []);

  const loadHomeData = useCallback(async () => {
    if (isMountedRef.current) {
      setError(null);
    }
    try {
      const [prodRes, offersRes, streakRes, walletRes, settingsRes] =
        await Promise.allSettled([
          get<Product[]>(ENDPOINTS.PRODUCTS),
          get<HomeOffer[]>(ENDPOINTS.OFFERS),
          get<StreakResponse>(ENDPOINTS.STREAK),
          get<WalletResponse>(ENDPOINTS.CUSTOMER_WALLET),
          get<AppSettings>(ENDPOINTS.SETTINGS),
        ]);

      if (!isMountedRef.current) {
        return;
      }

      if (prodRes.status === 'rejected') {
        setError(extractErrorMessage(prodRes.reason));
      } else {
        setProducts(Array.isArray(prodRes.value) ? prodRes.value : []);
      }

      if (offersRes.status === 'fulfilled') {
        setOffers(Array.isArray(offersRes.value) ? offersRes.value : []);
      } else {
        setOffers([]);
      }

      if (streakRes.status === 'fulfilled') {
        setStreak(streakRes.value ?? null);
      }

      if (walletRes.status === 'fulfilled') {
        setWallet(walletRes.value ?? null);
      }

      if (settingsRes.status === 'fulfilled') {
        setSettings(settingsRes.value ?? null);
      }
    } catch (err) {
      if (isMountedRef.current) {
        setError(extractErrorMessage(err));
      }
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadHomeData();
  }, [loadHomeData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadHomeData();
    setRefreshing(false);
  };

  const handleQuickAdd = (product: Product) => {
    if (product.allowSubscription) {
      navigation.navigate('ProductDetails', {
        productId: product.id,
        product,
      });
      return;
    }
    dispatch(
      addToCart({
        id: `${product.id}_once_${Date.now()}`,
        product,
        quantity: 1,
        orderType: 'once',
      }),
    );
    Toast(`${product.name} added to cart`);
  };

  if (loading && products === null) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <Header title="MorningPail" showConsumerActions />
        <Loader message="Loading fresh dairy..." />
      </SafeAreaView>
    );
  }

  const productList = products ?? [];
  const offerList = offers ?? [];
  const categories = Array.from(
    new Set(productList.map(p => p?.category ?? 'Dairy')),
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="MorningPail" showConsumerActions />

      {!isOnline ? (
        <View style={styles.offlineBanner}>
          <Icon
            name="wifi_off"
            size={MS(16)}
            color={LightTheme.onWarningContainer}
          />
          <Text style={styles.offlineText}>
            You are offline. Showing cached catalogue.
          </Text>
        </View>
      ) : null}

      {error ? (
        <ErrorState message={error} onRetry={loadHomeData} />
      ) : productList.length === 0 ? (
        <EmptyState
          title="No products available"
          subtitle="Check back soon for fresh morning deliveries."
        />
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        >
          {/* Streak Card */}
          {streak ? (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => navigation.navigate('Rewards')}
              style={styles.streakCard}
            >
              <View style={styles.streakLeft}>
                <Icon
                  name="local_fire_department"
                  size={MS(28)}
                  color="#F59E0B"
                />
                <View style={styles.streakTextWrap}>
                  <Text style={styles.streakTitle}>
                    {streak.current}-Day Morning Streak
                  </Text>
                  <Text style={styles.streakSub}>
                    Longest: {streak.longest} days
                  </Text>
                </View>
              </View>
              <Icon
                name="chevron_right"
                size={MS(22)}
                color={LightTheme.outline}
              />
            </TouchableOpacity>
          ) : null}

          {/* Low-Balance Warning */}
          {wallet?.lowBalance?.isLow ? (
            <View style={styles.lowBalanceCard}>
              <View style={styles.lowBalanceLeft}>
                <Icon
                  name="error"
                  size={MS(22)}
                  color={LightTheme.error}
                />
                <View style={styles.lowBalanceText}>
                  <Text style={styles.lowBalanceTitle}>
                    Low Wallet Balance (
                    {formatRupeesFromPaise(wallet.availablePaise)})
                  </Text>
                  <Text style={styles.lowBalanceSub}>
                    Covers {wallet.lowBalance.coveredDays} day(s). Suggested
                    recharge:{' '}
                    {formatRupeesFromPaise(
                      wallet.lowBalance.suggestedAmountPaise,
                    )}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.rechargeBtn}
                onPress={() => navigation.navigate('Wallet' as never)}
              >
                <Text style={styles.rechargeText}>Recharge</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {/* Cutoff Info */}
          {settings ? (
            <View style={styles.cutoffBanner}>
              <Icon
                name="schedule"
                size={MS(16)}
                color={LightTheme.primary}
              />
              <Text style={styles.cutoffBannerText}>
                Order cutoff: {settings.orderCutoff} IST • Delivered before{' '}
                {settings.riderLockout} IST
              </Text>
            </View>
          ) : null}

          {/* Server Offers Slider */}
          {offerList.length > 0 ? (
            <>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Offers for You</Text>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.offersSlider}
              >
                {offerList.map(offer => (
                  <TouchableOpacity
                    key={offer.id}
                    style={styles.offerBanner}
                    onPress={() => navigation.navigate('Wallet' as never)}
                  >
                    <Text style={styles.offerBannerTitle}>{offer.title}</Text>
                    <Text style={styles.offerBannerText}>
                      {offer.displayText}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </>
          ) : null}

          {/* All Products */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>All Products</Text>
          </View>
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={productList}
            keyExtractor={item => item.id}
            renderItem={({ item }) => (
              <ProductCard
                product={item}
                onPress={() =>
                  navigation.navigate('ProductDetails', {
                    productId: item.id,
                    product: item,
                  })
                }
                onQuickAdd={() => handleQuickAdd(item)}
              />
            )}
          />

          {/* Dairy Groups */}
          {categories.map(category => (
            <View key={category} style={styles.groupBlock}>
              <Text style={styles.groupTitle}>{category}</Text>
              <View style={styles.grid}>
                {productList
                  .filter(p => (p?.category ?? 'Dairy') === category)
                  .map(item => (
                    <ProductCard
                      key={`${category}_${item.id}`}
                      product={item}
                      compact
                      onPress={() =>
                        navigation.navigate('ProductDetails', {
                          productId: item.id,
                          product: item,
                        })
                      }
                      onQuickAdd={() => handleQuickAdd(item)}
                    />
                  ))}
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: LightTheme.background },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HS(8),
    backgroundColor: LightTheme.warningContainer,
    paddingHorizontal: HS(16),
    paddingVertical: VS(8),
  },
  offlineText: {
    fontFamily: Fonts.medium,
    fontSize: MS(12),
    color: LightTheme.onWarningContainer,
  },
  scroll: { flex: 1 },
  content: { padding: HS(16), paddingBottom: VS(32) },
  streakCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: LightTheme.surface,
    borderRadius: MS(14),
    padding: MS(14),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
    marginBottom: VS(12),
  },
  streakLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  streakTextWrap: {
    marginLeft: HS(10),
    flex: 1,
  },
  streakTitle: {
    fontFamily: Fonts.bold,
    fontSize: MS(15),
    fontWeight: '700',
    color: LightTheme.onSurface,
  },
  streakSub: {
    fontFamily: Fonts.regular,
    fontSize: MS(12),
    color: LightTheme.onSurfaceVariant,
    marginTop: VS(2),
  },
  lowBalanceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: LightTheme.errorContainer,
    borderRadius: MS(14),
    padding: MS(12),
    marginBottom: VS(12),
  },
  lowBalanceLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: HS(8),
  },
  lowBalanceText: {
    marginLeft: HS(8),
    flex: 1,
  },
  lowBalanceTitle: {
    fontFamily: Fonts.bold,
    fontSize: MS(13),
    fontWeight: '700',
    color: LightTheme.onErrorContainer,
  },
  lowBalanceSub: {
    fontFamily: Fonts.regular,
    fontSize: MS(12),
    color: LightTheme.onErrorContainer,
  },
  rechargeBtn: {
    backgroundColor: LightTheme.error,
    paddingHorizontal: HS(12),
    paddingVertical: VS(7),
    borderRadius: MS(8),
  },
  rechargeText: {
    color: '#FFFFFF',
    fontFamily: Fonts.semiBold,
    fontSize: MS(12),
    fontWeight: '600',
  },
  cutoffBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HS(8),
    backgroundColor: LightTheme.primarySoft,
    borderRadius: MS(10),
    paddingHorizontal: HS(12),
    paddingVertical: VS(9),
    marginBottom: VS(14),
  },
  cutoffBannerText: {
    fontFamily: Fonts.medium,
    fontSize: MS(12),
    color: LightTheme.primary,
  },
  sectionHeader: {
    marginTop: VS(6),
    marginBottom: VS(10),
  },
  sectionTitle: {
    fontFamily: Fonts.bold,
    fontSize: MS(16),
    fontWeight: '700',
    color: LightTheme.onBackground,
  },
  offersSlider: {
    marginBottom: VS(14),
  },
  offerBanner: {
    backgroundColor: LightTheme.primary,
    borderRadius: MS(14),
    padding: MS(14),
    width: HS(260),
    marginRight: HS(12),
  },
  offerBannerTitle: {
    fontFamily: Fonts.bold,
    fontSize: MS(15),
    fontWeight: '700',
    color: LightTheme.onPrimary,
  },
  offerBannerText: {
    marginTop: VS(4),
    fontFamily: Fonts.medium,
    fontSize: MS(12),
    color: '#DBEAFE',
  },
  groupBlock: {
    marginTop: VS(18),
  },
  groupTitle: {
    fontFamily: Fonts.bold,
    fontSize: MS(15),
    fontWeight: '700',
    color: LightTheme.onBackground,
    marginBottom: VS(10),
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
});

export default Home;
