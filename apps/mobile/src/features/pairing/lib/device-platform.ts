import type { DevicePlatform } from '@hackathon/core';
import { Platform } from 'react-native';

/** The platform pair_device records: only the system, nothing that identifies the phone (ADR-012). */
export function devicePlatform(os: string = Platform.OS): DevicePlatform {
  if (os === 'ios') return 'ios';
  if (os === 'android') return 'android';
  return 'web';
}
