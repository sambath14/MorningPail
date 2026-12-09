import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from '../../../Components/Icon/Icon';
import { useLocationPermission } from '../../../Hooks/useLocationPermission';
import { DarkTheme, Fonts } from '../../Utils/ColorFonts';
import { HS, MS, VS } from '../../Utils/Constants';

interface LocationPermissionProps {
  onComplete: (granted: boolean, gpsOff: boolean) => void;
}

const LocationPermission: React.FC<LocationPermissionProps> = ({
  onComplete,
}) => {
  const { status, request, openSettings, getCurrentPosition } =
    useLocationPermission();
  const [checking, setChecking] = useState(false);

  const handleAllowLocation = async () => {
    setChecking(true);
    try {
      const nextStatus = await request();
      if (nextStatus === 'granted') {
        const pos = await getCurrentPosition();
        onComplete(true, pos === null && status === 'gps_off');
      }
    } finally {
      setChecking(false);
    }
  };

  const isDenied = status === 'denied';
  const isBlocked = status === 'blocked';
  const isGpsOff = status === 'gps_off';

  return (
    <SafeAreaView style={styles.safe}>
      {isGpsOff ? (
        <View style={styles.gpsBanner}>
          <Text style={styles.gpsBannerText}>
            Location is off. Turn it on to record delivery locations
          </Text>
          <TouchableOpacity style={styles.turnOnBtn} onPress={openSettings}>
            <Text style={styles.turnOnText}>Turn on</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <View style={styles.content}>
        <View style={styles.iconCircle}>
          <Icon
            name={isDenied || isBlocked ? 'location_off' : 'my_location'}
            size={MS(48)}
            color={isDenied || isBlocked ? DarkTheme.error : DarkTheme.primary}
          />
        </View>

        <Text style={styles.title}>
          {isBlocked
            ? 'Location permission blocked'
            : isDenied
              ? 'Location access denied'
              : 'Allow location access'}
        </Text>
        <Text style={styles.body}>
          {isBlocked
            ? 'Location permission was permanently denied. Open Settings to allow location access.'
            : isDenied
              ? 'Location permission helps verify each morning delivery. You can retry or continue without it.'
              : 'We record your location when you mark a delivery. Used only while you are on a route.'}
        </Text>

        {isBlocked ? (
          <TouchableOpacity style={styles.primaryBtn} onPress={openSettings}>
            <Text style={styles.primaryBtnText}>Open settings</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={handleAllowLocation}
            disabled={checking}
          >
            <Text style={styles.primaryBtnText}>
              {checking
                ? 'Checking location...'
                : isDenied
                  ? 'Retry permission'
                  : 'Allow location'}
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.secondaryBtn}
          onPress={() => onComplete(false, isGpsOff)}
        >
          <Text style={styles.secondaryBtnText}>Not now</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: DarkTheme.background,
  },
  gpsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: DarkTheme.errorContainer,
    paddingHorizontal: HS(16),
    paddingVertical: VS(12),
  },
  gpsBannerText: {
    flex: 1,
    fontFamily: Fonts.semiBold,
    fontSize: MS(13),
    color: DarkTheme.onErrorContainer,
    marginRight: HS(10),
  },
  turnOnBtn: {
    backgroundColor: '#DC2626',
    paddingHorizontal: HS(12),
    paddingVertical: VS(6),
    borderRadius: MS(8),
  },
  turnOnText: {
    fontFamily: Fonts.bold,
    fontSize: MS(12),
    color: '#FFFFFF',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: HS(24),
  },
  iconCircle: {
    width: MS(96),
    height: MS(96),
    borderRadius: MS(48),
    backgroundColor: DarkTheme.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: VS(24),
  },
  title: {
    fontFamily: Fonts.bold,
    fontSize: MS(24),
    fontWeight: '700',
    color: DarkTheme.onSurface,
    textAlign: 'center',
  },
  body: {
    marginTop: VS(10),
    fontFamily: Fonts.regular,
    fontSize: MS(15),
    color: DarkTheme.onSurfaceVariant,
    textAlign: 'center',
    lineHeight: MS(22),
    marginBottom: VS(32),
  },
  primaryBtn: {
    width: '100%',
    height: VS(54),
    borderRadius: MS(14),
    backgroundColor: DarkTheme.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: VS(12),
  },
  primaryBtnText: {
    fontFamily: Fonts.bold,
    fontSize: MS(16),
    fontWeight: '700',
    color: DarkTheme.onPrimaryContainer,
  },
  secondaryBtn: {
    width: '100%',
    height: VS(48),
    borderRadius: MS(14),
    backgroundColor: DarkTheme.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(15),
    color: DarkTheme.onSurfaceVariant,
  },
});

export default LocationPermission;
