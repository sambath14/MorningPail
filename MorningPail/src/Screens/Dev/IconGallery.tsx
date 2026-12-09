import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Header from '../../Components/Header/Header';
import Icon, { ICON_MAP } from '../../Components/Icon/Icon';
import { Fonts, LightTheme } from '../Utils/ColorFonts';
import { HS, MS, VS } from '../Utils/Constants';

const IconGallery: React.FC = () => {
  const names = Object.keys(ICON_MAP);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title={`Icon Gallery (${names.length})`} showBack />
      <ScrollView contentContainerStyle={styles.grid}>
        {names.map(name => (
          <View key={name} style={styles.cell}>
            <Icon name={name} size={MS(24)} color={LightTheme.primary} />
            <Text style={styles.label} numberOfLines={2}>
              {name}
            </Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: LightTheme.background },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: HS(12),
    gap: HS(8),
  },
  cell: {
    width: '31%',
    backgroundColor: LightTheme.surface,
    borderRadius: MS(10),
    padding: MS(10),
    alignItems: 'center',
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
    marginBottom: VS(8),
  },
  label: {
    marginTop: VS(6),
    fontFamily: Fonts.regular,
    fontSize: MS(10),
    color: LightTheme.onSurfaceVariant,
    textAlign: 'center',
  },
});

export default IconGallery;
