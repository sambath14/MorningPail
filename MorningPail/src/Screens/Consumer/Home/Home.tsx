import React, { useCallback, useEffect, useState } from 'react';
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
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useDispatch, useSelector } from 'react-redux';
import { extractErrorMessage, get, post } from '../../../ApiClient/ApiClient';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import EmptyState from '../../../Components/EmptyState/EmptyState';
import ErrorState from '../../../Components/ErrorState/ErrorState';
import Header from '../../../Components/Header/Header';
import Loader from '../../../Components/Loader/Loader';
import ProductCard from '../../../Components/ProductCard/ProductCard';
import StatusBadge from '../../../Components/StatusBadge/StatusBadge';
import { addToCart } from '../../../Hooks/Redux/Cart';
import { RootState } from '../../../Hooks/Redux/Store';
import { Fonts, LightTheme } from '../../Utils/ColorFonts';
import { HS, MS, Toast, VS } from '../../Utils/Constants';
import { OfferBanner, Product, RootStackParamList } from '../../Utils/Types';

const MOCK_OFFERS: OfferBanner[] = [
  {
    id: 3,
    title: '5% recharge bonus',
    type: 'recharge_bonus',
    discountType: 'percent',
    value: 5,
    displayText: '5% bonus on ₹2,000+ (up to ₹200)',
  },
];

const MOCK_PRODUCTS: Product[] = [
  {
    id: '1',
    name: 'Cow Milk',
    unit: '500 ml',
    price: 60,
    pricePaise: 6000,
    category: 'Milk',
    subscribable: true,
    allowOneTime: true,
    allowSubscription: true,
    subscriptionFrequencies: ['daily', 'alternate', 'weekdays'],
    subscriptionPlanDays: [7, 14, 28, 30],
    inStock: true,
    badge: 'Bestseller',
    description: 'Farm-fresh cow milk delivered chilled before 7 AM.',
  },
  {
    id: '2',
    name: 'Full Cream Buffalo Milk',
    unit: '1 L',
    price: 76,
    pricePaise: 7600,
    category: 'Milk',
    subscribable: true,
    allowOneTime: true,
    allowSubscription: true,
    subscriptionFrequencies: ['daily', 'alternate'],
    subscriptionPlanDays: [7, 14, 28],
    inStock: true,
    description: 'Rich, creamy buffalo milk ideal for tea, curd, and paneer.',
  },
  {
    id: '3',
    name: 'Malai Paneer',
    unit: '200 g',
    price: 90,
    pricePaise: 9000,
    category: 'Curd & Paneer',
    subscribable: false,
    allowOneTime: true,
    allowSubscription: false,
    inStock: true,
    badge: 'Fresh',
    description: 'Soft, preservative-free malai paneer made fresh every morning.',
  },
  {
    id: '4',
    name: 'Artisanal Bilona Ghee',
    unit: '500 ml',
    price: 680,
    pricePaise: 68000,
    category: 'Ghee & Butter',
    subscribable: false,
    allowOneTime: true,
    allowSubscription: false,
    inStock: true,
    description: 'Traditional hand-churned A2 bilona cow ghee.',
  },
];

const Home: React.FC = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const dispatch = useDispatch();
  const user = useSelector((state: RootState) => state.auth.user);

  const [products, setProducts] = useState<Product[]>(MOCK_PRODUCTS);
  const [offers, setOffers] = useState<OfferBanner[]>(MOCK_OFFERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tomorrowSkipped, setTomorrowSkipped] = useState(false);
  const [cutoffText, setCutoffText] = useState('02h 14m left before 8:00 PM IST');

  const walletBalance = user?.walletBalance ?? 120;
  const dailySpend = 60;
  const daysCover = Math.floor(walletBalance / dailySpend);
  const isLowBalance = daysCover < 2;

  useEffect(() => {
    const unsub = NetInfo.addEventListener(state => {
      setIsOnline(
        Boolean(state.isConnected && state.isInternetReachable !== false),
      );
    });
    return () => unsub();
  }, []);

  const loadHomeData = useCallback(async () => {
    setError(null);
    try {
      const [prodRes, homeRes] = await Promise.allSettled([
        get<Product[] | { data?: Product[] }>(ENDPOINTS.PRODUCTS),
        get<{ data?: { offers?: OfferBanner[] }; offers?: OfferBanner[] }>(
          ENDPOINTS.HOME,
        ),
      ]);

      if (prodRes.status === 'fulfilled') {
        const val = prodRes.value;
        const list = Array.isArray(val) ? val : val?.data;
        if (Array.isArray(list)) {
          setProducts(
            list.map(p => ({
              ...p,
              id: String(p?.id ?? ''),
              name: p?.name ?? 'Product',
              unit: p?.unit ?? '',
              category: p?.category ?? 'Dairy',
              price: p?.price ?? Math.round((p?.pricePaise ?? 0) / 100),
              subscribable: Boolean(p?.allowSubscription ?? p?.subscribable),
            })),
          );
        }
      } else if (prodRes.status === 'rejected') {
        const reason = prodRes.reason as { response?: unknown };
        if (reason?.response) {
          setError(extractErrorMessage(reason));
        }
      }

      if (homeRes.status === 'fulfilled') {
        const serverOffers =
          homeRes.value?.data?.offers ?? homeRes.value?.offers;
        if (Array.isArray(serverOffers)) {
          setOffers(serverOffers);
        }
      }
    } catch {
      // Fallback to mock data if offline/unreachable
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHomeData();
  }, [loadHomeData]);

  useEffect(() => {
    const updateCutoff = () => {
      const now = new Date();
      const cutoff = new Date(now);
      cutoff.setHours(20, 0, 0, 0);
      if (now >= cutoff) {
        setCutoffText('8:00 PM IST cutoff passed for tomorrow');
        return;
      }
      const diffMs = cutoff.getTime() - now.getTime();
      const hrs = Math.floor(diffMs / 3600000);
      const mins = Math.floor((diffMs % 3600000) / 60000);
      setCutoffText(`${hrs}h ${mins}m left before 8:00 PM IST cutoff`);
    };
    updateCutoff();
    const timer = setInterval(updateCutoff, 60000);
    return () => clearInterval(timer);
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadHomeData();
    setRefreshing(false);
  };

  const handleQuickAdd = (product: Product) => {
    const isSubscribable = product.allowSubscription ?? product.subscribable;
    if (isSubscribable) {
      navigation.navigate('ProductDetails', { product });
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

  const handleSkipTomorrow = async () => {
    try {
      await post(ENDPOINTS.SUBSCRIPTION_SKIP('active'), {
        date: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
      });
    } catch {
      // Optimistic toggle
    }
    setTomorrowSkipped(prev => !prev);
    Toast(
      tomorrowSkipped
        ? 'Tomorrow delivery resumed'
        : 'Tomorrow delivery skipped',
    );
  };

  const categories = Array.from(new Set(products.map(p => p.category)));

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <Header title="MorningPail" showConsumerActions unreadNotifications={2} />
        <Loader message="Loading fresh dairy..." />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header
        title="MorningPail"
        showConsumerActions
        unreadNotifications={2}
      />

      {!isOnline ? (
        <View style={styles.offlineBanner}>
          <Icon
            name="wifi-off"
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
      ) : products.length === 0 ? (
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
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => navigation.navigate('Rewards')}
            style={styles.streakCard}
          >
            <View style={styles.streakLeft}>
              <Icon name="fire" size={MS(28)} color="#F59E0B" />
              <View style={styles.streakTextWrap}>
                <Text style={styles.streakTitle}>
                  {user?.streakDays ?? 12}-Day Morning Streak
                </Text>
                <Text style={styles.streakSub}>
                  2 more days to unlock ₹50 dairy cashback
                </Text>
              </View>
            </View>
            <Icon
              name="chevron-right"
              size={MS(22)}
              color={LightTheme.outline}
            />
          </TouchableOpacity>

          {/* Low-Balance Warning */}
          {isLowBalance ? (
            <View style={styles.lowBalanceCard}>
              <View style={styles.lowBalanceLeft}>
                <Icon
                  name="alert-circle"
                  size={MS(22)}
                  color={LightTheme.error}
                />
                <View style={styles.lowBalanceText}>
                  <Text style={styles.lowBalanceTitle}>
                    Low Wallet Balance (₹{walletBalance})
                  </Text>
                  <Text style={styles.lowBalanceSub}>
                    Covers less than 2 days of deliveries. Recharge now.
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

          {/* Tomorrow's Delivery Summary */}
          <View style={styles.summaryCard}>
            <View style={styles.summaryTop}>
              <Text style={styles.sectionTitle}>Tomorrow’s Delivery</Text>
              <StatusBadge
                label={tomorrowSkipped ? 'Skipped' : 'Scheduled'}
                variant={tomorrowSkipped ? 'warning' : 'success'}
              />
            </View>
            <Text style={styles.summaryItems}>
              2× Cow Milk (500 ml) • 1× Malai Paneer (200 g)
            </Text>
            <Text style={styles.cutoffText}>{cutoffText}</Text>
            <TouchableOpacity
              onPress={handleSkipTomorrow}
              style={styles.skipBtn}
            >
              <Text style={styles.skipBtnText}>
                {tomorrowSkipped ? 'Undo Skip' : 'Skip Tomorrow'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Server Offers Slider (displayText) */}
          {offers.length > 0 ? (
            <>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Offers for You</Text>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.offersSlider}
              >
                {offers.map(offer => (
                  <TouchableOpacity
                    key={String(offer.id)}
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
            data={products}
            keyExtractor={item => item.id}
            renderItem={({ item }) => (
              <ProductCard
                product={item}
                onPress={() =>
                  navigation.navigate('ProductDetails', { product: item })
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
                {products
                  .filter(p => p.category === category)
                  .map(item => (
                    <ProductCard
                      key={`${category}_${item.id}`}
                      product={item}
                      compact
                      onPress={() =>
                        navigation.navigate('ProductDetails', { product: item })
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
  summaryCard: {
    backgroundColor: LightTheme.surface,
    borderRadius: MS(14),
    padding: MS(14),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
    marginBottom: VS(18),
  },
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryItems: {
    marginTop: VS(8),
    fontFamily: Fonts.medium,
    fontSize: MS(14),
    color: LightTheme.onSurface,
  },
  cutoffText: {
    marginTop: VS(4),
    fontFamily: Fonts.regular,
    fontSize: MS(12),
    color: LightTheme.warning,
  },
  skipBtn: {
    marginTop: VS(10),
    alignSelf: 'flex-start',
    paddingHorizontal: HS(12),
    paddingVertical: VS(6),
    borderRadius: MS(8),
    backgroundColor: LightTheme.surfaceVariant,
  },
  skipBtnText: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(12),
    fontWeight: '600',
    color: LightTheme.onSecondaryContainer,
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
