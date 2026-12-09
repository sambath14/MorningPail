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
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useDispatch, useSelector } from 'react-redux';
import { get, post } from '../../../ApiClient/ApiClient';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import Header from '../../../Components/Header/Header';
import ProductCard from '../../../Components/ProductCard/ProductCard';
import StatusBadge from '../../../Components/StatusBadge/StatusBadge';
import { addToCart } from '../../../Hooks/Redux/Cart';
import { RootState } from '../../../Hooks/Redux/Store';
import { Fonts, LightTheme } from '../../Utils/ColorFonts';
import { HS, MS, Toast, VS } from '../../Utils/Constants';
import { Product, RootStackParamList } from '../../Utils/Types';

const MOCK_PRODUCTS: Product[] = [
  {
    id: 'prod_1',
    name: 'A2 Desi Cow Milk',
    unit: '500 ml',
    price: 42,
    mrp: 48,
    category: 'Fresh Milk',
    subscribable: true,
    inStock: true,
    badge: 'Bestseller',
    description: 'Farm-fresh A2 Gir cow milk delivered chilled before 7 AM.',
  },
  {
    id: 'prod_2',
    name: 'Full Cream Buffalo Milk',
    unit: '1 L',
    price: 76,
    category: 'Fresh Milk',
    subscribable: true,
    inStock: true,
    description: 'Rich, creamy buffalo milk ideal for tea, curd, and paneer.',
  },
  {
    id: 'prod_3',
    name: 'Malai Paneer',
    unit: '200 g',
    price: 95,
    mrp: 110,
    category: 'Paneer & Curd',
    subscribable: true,
    inStock: true,
    badge: 'New',
    description: 'Soft, preservative-free malai paneer made fresh every morning.',
  },
  {
    id: 'prod_4',
    name: 'Artisanal Bilona Ghee',
    unit: '500 ml',
    price: 680,
    mrp: 750,
    category: 'Ghee & Butter',
    subscribable: false,
    inStock: true,
    badge: 'Offer',
    description: 'Traditional hand-churned A2 bilona cow ghee.',
  },
];

const Home: React.FC = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const dispatch = useDispatch();
  const user = useSelector((state: RootState) => state.auth.user);

  const [products, setProducts] = useState<Product[]>(MOCK_PRODUCTS);
  const [refreshing, setRefreshing] = useState(false);
  const [tomorrowSkipped, setTomorrowSkipped] = useState(false);
  const [cutoffText, setCutoffText] = useState('02h 14m left before 8:00 PM IST');

  const walletBalance = user?.walletBalance ?? 120;
  const dailySpend = 84;
  const daysCover = Math.floor(walletBalance / dailySpend);
  const isLowBalance = daysCover < 2;

  const loadHomeData = useCallback(async () => {
    try {
      const data = await get<Product[]>(ENDPOINTS.PRODUCTS);
      if (Array.isArray(data) && data.length > 0) {
        setProducts(data);
      }
    } catch {
      // Keep fallback mock products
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
    if (product.subscribable) {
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

  const categories = Array.from(new Set((products ?? []).map(p => p.category)));

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header
        title="MorningPail"
        showConsumerActions
        unreadNotifications={2}
      />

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
          <Icon name="chevron-right" size={MS(22)} color={LightTheme.outline} />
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
            2x A2 Desi Cow Milk (500 ml) • 1x Malai Paneer (200 g)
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

        {/* Offers / New Products Slider */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Offers & New Arrivals</Text>
        </View>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={products.filter(p => Boolean(p.badge))}
          keyExtractor={item => `offer_${item.id}`}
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
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: LightTheme.background,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: HS(16),
    paddingBottom: VS(32),
  },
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
