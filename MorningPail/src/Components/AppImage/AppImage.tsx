import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ImageResizeMode,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { getCategoryPlaceholder } from '../../assets/Images/ImgIndex';
import { LightTheme } from '../../Screens/Utils/ColorFonts';
import Icon from '../Icon/Icon';

interface AppImageProps {
  uri?: string | null;
  category?: string | null;
  width?: number | `${number}%`;
  height?: number;
  aspectRatio?: number;
  borderRadius?: number;
  resizeMode?: ImageResizeMode;
  style?: ViewStyle;
}

const AppImage: React.FC<AppImageProps> = ({
  uri,
  category,
  width = '100%',
  height = 96,
  aspectRatio,
  borderRadius = 10,
  resizeMode = 'cover',
  style,
}) => {
  const [loading, setLoading] = useState(Boolean(uri));
  const [failed, setFailed] = useState(false);

  const hasValidRemoteUri = Boolean(
    uri &&
      !failed &&
      (uri.startsWith('https://') ||
        uri.startsWith('file://') ||
        uri.startsWith('content://')),
  );

  const placeholder = getCategoryPlaceholder(category);

  return (
    <View
      style={[
        styles.container,
        { width, height, aspectRatio, borderRadius },
        style,
      ]}
    >
      <Image
        source={hasValidRemoteUri ? { uri: uri as string } : placeholder}
        style={[styles.image, { borderRadius }]}
        resizeMode={resizeMode}
        onLoadStart={() => {
          if (hasValidRemoteUri) {
            setLoading(true);
          }
        }}
        onLoadEnd={() => setLoading(false)}
        onError={() => {
          setFailed(true);
          setLoading(false);
        }}
      />

      {!hasValidRemoteUri ? (
        <View style={styles.overlayIcon} pointerEvents="none">
          <Icon
            name="water_drop"
            size={Math.min(36, Math.round(height * 0.38))}
            color={LightTheme.primaryContainer}
          />
        </View>
      ) : null}

      {loading && hasValidRemoteUri ? (
        <View style={styles.loaderOverlay}>
          <ActivityIndicator size="small" color={LightTheme.primary} />
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    backgroundColor: LightTheme.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  overlayIcon: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loaderOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(239, 246, 255, 0.7)',
  },
});

export default AppImage;
