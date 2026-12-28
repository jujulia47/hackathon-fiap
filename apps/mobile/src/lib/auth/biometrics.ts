// The phone's biometrics, for leaving "Usar como [filho]" (ADR-019). Only the fingerprint or the face:
// never the phone's PIN or pattern (disableDeviceFallback), which a child may know.
import type { BiometricsState } from '@hackathon/core';
import * as LocalAuthentication from 'expo-local-authentication';

/** Whether the phone has the sensor and someone registered on it. False on any failure. */
export async function biometricsState(): Promise<BiometricsState> {
  try {
    const [hardware, enrolled] = await Promise.all([LocalAuthentication.hasHardwareAsync(), LocalAuthentication.isEnrolledAsync()]);
    return { hardware, enrolled };
  } catch {
    return { hardware: false, enrolled: false };
  }
}

/** Asks the system's biometric prompt. True only when it confirmed. */
export async function confirmWithBiometrics(promptMessage: string, cancelLabel: string): Promise<boolean> {
  try {
    const result = await LocalAuthentication.authenticateAsync({ promptMessage, cancelLabel, disableDeviceFallback: true });
    return result.success;
  } catch {
    return false;
  }
}
