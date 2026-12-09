import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { Fonts, LightTheme } from '../Utils/ColorFonts';
import { HS, MS, VS } from '../Utils/Constants';
import { RootStackParamList } from '../Utils/Types';

const RoleSelect: React.FC = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.brand}>MorningPail</Text>
        <Text style={styles.title}>Choose your role</Text>
        <Text style={styles.subtitle}>
          Select how you would like to sign in for this session.
        </Text>
      </View>

      <View style={styles.cards}>
        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.card}
          onPress={() => navigation.navigate('Login', { role: 'customer' })}
        >
          <View style={styles.iconCircle}>
            <Icon
              name="home-heart"
              size={MS(30)}
              color={LightTheme.primaryContainer}
            />
          </View>
          <View style={styles.cardText}>
            <Text style={styles.cardTitle}>Customer</Text>
            <Text style={styles.cardDesc}>
              Manage daily milk subscriptions, wallet, and morning deliveries.
            </Text>
          </View>
          <Icon name="chevron-right" size={MS(24)} color={LightTheme.outline} />
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.card}
          onPress={() => navigation.navigate('Login', { role: 'rider' })}
        >
          <View style={[styles.iconCircle, { backgroundColor: '#EEF2FF' }]}>
            <Icon
              name="moped-outline"
              size={MS(30)}
              color={LightTheme.primary}
            />
          </View>
          <View style={styles.cardText}>
            <Text style={styles.cardTitle}>Rider</Text>
            <Text style={styles.cardDesc}>
              View assigned route stops, capture delivery proof, and sync offline.
            </Text>
          </View>
          <Icon name="chevron-right" size={MS(24)} color={LightTheme.outline} />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: LightTheme.background,
    paddingHorizontal: HS(20),
    justifyContent: 'center',
  },
  header: {
    marginBottom: VS(28),
  },
  brand: {
    fontFamily: Fonts.bold,
    fontSize: MS(14),
    fontWeight: '700',
    color: LightTheme.primaryContainer,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  title: {
    marginTop: VS(8),
    fontFamily: Fonts.bold,
    fontSize: MS(26),
    fontWeight: '700',
    color: LightTheme.onBackground,
  },
  subtitle: {
    marginTop: VS(6),
    fontFamily: Fonts.regular,
    fontSize: MS(14),
    color: LightTheme.onSurfaceVariant,
  },
  cards: {
    gap: VS(14),
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: LightTheme.surface,
    borderRadius: MS(16),
    padding: MS(16),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
  },
  iconCircle: {
    width: MS(54),
    height: MS(54),
    borderRadius: MS(14),
    backgroundColor: LightTheme.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: HS(14),
  },
  cardText: {
    flex: 1,
  },
  cardTitle: {
    fontFamily: Fonts.bold,
    fontSize: MS(17),
    fontWeight: '700',
    color: LightTheme.onSurface,
  },
  cardDesc: {
    marginTop: VS(4),
    fontFamily: Fonts.regular,
    fontSize: MS(13),
    color: LightTheme.onSurfaceVariant,
    lineHeight: MS(18),
  },
});

export default RoleSelect;
