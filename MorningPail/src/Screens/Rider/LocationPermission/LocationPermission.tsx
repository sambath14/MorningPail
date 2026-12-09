import React, { useState } from 'react';
import {
  Linking,
  PermissionsAndroid,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Geolocation from '@react-native-community/geolocation';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { DarkTheme, Fonts } from '../../Utils/ColorFonts';
import { HS, MS, VS } from '../../Utils/Constants';

interface LocationPermissionProps {
  onComplete: (granted: boolean, gpsOff: boolean) => void;
}

const LocationPermission: React.FC<LocationPermissionProps> = ({
  onComplete,
}) => {
  const [denied, setDenied] = useState(false);
  const [gpsOff, setGpsOff] = useState(false);
  const [checking, setChecking] = useState(false);

  const checkGpsAndProceed = () => {
    Geolocation.getCurrentPosition(
      () => {
        setChecking(false);
        setGpsOff(false);
        onComplete(true, false);
      },
      err => {
        setChecking(false);
        if (err.code === 2 || err.code === 3) {
          setGpsOff(true);
          onComplete(true, true);
        } else if (err.code === 1) {
          setDenied(true);
        } else {
          onComplete(true, true);
        }
      },
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 5000 },
    );
  };

  const handleAllowLocation = async () => {
    setChecking(true);
    setDenied(false);
    setGpsOff(false);

    if (Platform.OS === 'android') {
      try {
        const result = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          {
            title: 'Allow location access',
            message:
              'We record your location when you mark a delivery. Used only while you are on a route.',
            buttonPositive: 'Allow location',
            buttonNegative: 'Not now',
          },
        );
        if (result !== PermissionsAndroid.RESULTS.GRANTED) {
          setChecking(false);
          setDenied(true);
          return;
        }
      } catch {
        setChecking(false);
        setDenied(true);
        return;
      }
    } else {
      Geolocation.requestAuthorization();
    }

    checkGpsAndProceed();
  };

  return (
    <SafeAreaView style={styles.safe}>
      {gpsOff ? (
        <View style={styles.gpsBanner}>
          <Text style={styles.gpsBannerText}>
            Location is off. Turn it on to record delivery locations
          </Text>
          <TouchableOpacity
            style={styles.turnOnBtn}
            onPress={() => Linking.openSettings()}
          >
            <Text style={styles.turnOnText}>Turn on</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <View style={styles.content}>
        <View style={styles.iconCircle}>
          <Icon
            name={denied ? 'map-marker-off' : 'map-marker-radius'}
            size={MS(48)}
            color={denied ? DarkTheme.error : DarkTheme.primary}
          />
        </View>

        <Text style={styles.title}>
          {denied ? 'Location access denied' : 'Allow location access'}
        </Text>
        <Text style={styles.body}>
          {denied
            ? 'Location permission is required to record coordinates for each delivery. Enable it in Settings.'
            : 'We record your location when you mark a delivery. Used only while you are on a route.'}
        </Text>

        {denied ? (
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => Linking.openSettings()}
          >
            <Text style={styles.primaryBtnText}>Open settings</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={handleAllowLocation}
            disabled={checking}
          >
            <Text style={styles.primaryBtnText}>
              {checking ? 'Checking location...' : 'Allow location'}
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.secondaryBtn}
          onPress={() => onComplete(false, gpsOff)}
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
