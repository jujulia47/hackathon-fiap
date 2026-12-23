// Jest setup file (package.json, jest.setupFiles).
//
// react-native exposes Animated through a lazy getter: the first access loads it, and with it the
// native animated helper and the Fabric renderer (~100 modules). Without this file, that first access
// happens inside the first test that renders an animated component (the Spinner, the LoadingState),
// and with a cold transform cache on a busy CI runner it alone took over 5 s, the test timeout.
// Setup files have no timeout, so the load is paid once per test file, before any test runs.
import { Animated } from 'react-native';

export const loadedAnimated = Animated;
