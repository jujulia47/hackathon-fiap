// Jest setup file (package.json, jest.setupFiles): AsyncStorage has no native module under jest, so
// every test file gets the in-memory mock the library ships. Tests that keep something on the phone
// (the suggested time) read and clear it through the same AsyncStorage API.
import { jest } from '@jest/globals';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
