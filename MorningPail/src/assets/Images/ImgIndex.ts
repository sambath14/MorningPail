import { ImageSourcePropType } from 'react-native';

export const ImgIndex = {
  milk: require('./milk.png') as ImageSourcePropType,
  curdPaneer: require('./curd_paneer.png') as ImageSourcePropType,
  gheeButter: require('./ghee_butter.png') as ImageSourcePropType,
  genericDairy: require('./generic_dairy.png') as ImageSourcePropType,
};

export const getCategoryPlaceholder = (
  category?: string | null,
): ImageSourcePropType => {
  const lower = (category ?? '').toLowerCase();
  if (lower.includes('milk')) {
    return ImgIndex.milk;
  }
  if (lower.includes('curd') || lower.includes('paneer')) {
    return ImgIndex.curdPaneer;
  }
  if (lower.includes('ghee') || lower.includes('butter')) {
    return ImgIndex.gheeButter;
  }
  return ImgIndex.genericDairy;
};
