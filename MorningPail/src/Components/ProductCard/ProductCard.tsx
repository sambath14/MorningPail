import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { Fonts, LightTheme } from '../../Screens/Utils/ColorFonts';
import { HS, MS, VS } from '../../Screens/Utils/Constants';
import { Product } from '../../Screens/Utils/Types';
import StatusBadge from '../StatusBadge/StatusBadge';

interface ProductCardProps {
  product: Product;
  onPress: () => void;
  onQuickAdd?: () => void;
  compact?: boolean;
}

const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onPress,
  onQuickAdd,
  compact = false,
}) => {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={[styles.card, compact && styles.compactCard]}
    >
      <View style={styles.imageBox}>
        <Icon name="cup-water" size={MS(32)} color={LightTheme.primaryContainer} />
        {product.badge ? (
          <View style={styles.badgeWrap}>
            <StatusBadge label={product.badge} variant="info" />
          </View>
        ) : null}
      </View>

      <Text style={styles.name} numberOfLines={2}>
        {product.name}
      </Text>
      <Text style={styles.unit}>{product.unit}</Text>

      <View style={styles.footer}>
        <View>
          <Text style={styles.price}>₹{product.price}</Text>
          {product.mrp && product.mrp > product.price ? (
            <Text style={styles.mrp}>₹{product.mrp}</Text>
          ) : null}
        </View>

        {onQuickAdd ? (
          <TouchableOpacity
            onPress={onQuickAdd}
            style={styles.addButton}
            activeOpacity={0.8}
          >
            <Text style={styles.addText}>
              {product.subscribable ? 'Subscribe' : '+ Add'}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: LightTheme.surface,
    borderRadius: MS(14),
    padding: MS(12),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
    width: HS(162),
    marginRight: HS(12),
  },
  compactCard: {
    width: '48%',
    marginRight: 0,
    marginBottom: VS(12),
  },
  imageBox: {
    height: VS(84),
    borderRadius: MS(10),
    backgroundColor: LightTheme.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: VS(8),
  },
  badgeWrap: {
    position: 'absolute',
    top: VS(6),
    left: HS(6),
  },
  name: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(14),
    fontWeight: '600',
    color: LightTheme.onSurface,
    minHeight: VS(36),
  },
  unit: {
    fontFamily: Fonts.regular,
    fontSize: MS(12),
    color: LightTheme.onSurfaceVariant,
    marginTop: VS(2),
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: VS(10),
  },
  price: {
    fontFamily: Fonts.bold,
    fontSize: MS(15),
    fontWeight: '700',
    color: LightTheme.onSurface,
  },
  mrp: {
    fontFamily: Fonts.regular,
    fontSize: MS(11),
    color: LightTheme.outline,
    textDecorationLine: 'line-through',
  },
  addButton: {
    backgroundColor: LightTheme.primarySoft,
    borderColor: LightTheme.primaryContainer,
    borderWidth: 1,
    borderRadius: MS(8),
    paddingHorizontal: HS(10),
    paddingVertical: VS(5),
  },
  addText: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(12),
    fontWeight: '600',
    color: LightTheme.primary,
  },
});

export default ProductCard;
