// A check the Fabric renderer makes and jest does not: on Android (new architecture) the props differ
// turns an explicit undefined into null (ReactNativeAttributePayload) and then runs the style's
// process function. processTransform(null) throws "Cannot read property 'forEach' of null" (B3-9b).
// This walks what a test rendered and lists every style that would reach Fabric like that.
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import type { render } from '@testing-library/react-native';

/** What screen.container is (test-renderer is not a direct dependency). */
type TestInstance = Awaited<ReturnType<typeof render>>['container'];

/**
 * Style keys with a process function in Fabric (ReactNativeStyleAttributes): a null or undefined
 * value reaches it. Colors are left out: processColor accepts null.
 */
const PROCESSED_KEYS = [
  'transform',
  'transformOrigin',
  'aspectRatio',
  'fontVariant',
  'filter',
  'boxShadow',
  'backgroundImage',
  'backgroundSize',
  'backgroundPosition',
  'backgroundRepeat',
] as const;

type StyleInput = StyleProp<ViewStyle> | ((state: { pressed: boolean; hovered?: boolean }) => StyleProp<ViewStyle>);

/** The styles a node can have: Pressable's style function is read released and pressed. */
function stylesOf(style: StyleInput): { state: string; style: Record<string, unknown> }[] {
  if (typeof style === 'function') {
    return [false, true].map((pressed) => ({
      state: pressed ? 'pressed' : 'released',
      style: (StyleSheet.flatten(style({ pressed, hovered: false })) ?? {}) as Record<string, unknown>,
    }));
  }
  return [{ state: 'static', style: (StyleSheet.flatten(style) ?? {}) as Record<string, unknown> }];
}

type Fiber = {
  type: unknown;
  memoizedProps: Record<string, unknown> | null;
  child: Fiber | null;
  sibling: Fiber | null;
  return: Fiber | null;
};

const nameOf = (fiber: Fiber) => {
  if (typeof fiber.type === 'string') return fiber.type;
  const type = fiber.type as { displayName?: string; name?: string; render?: { displayName?: string; name?: string } } | null;
  return type?.displayName ?? type?.name ?? type?.render?.displayName ?? type?.render?.name ?? 'Anonymous';
};

/**
 * Every fiber of the rendered tree, host and composite: the host nodes the test renderer lists only
 * carry the style of the current state, and Pressable's style function is on its composite fiber.
 */
function fibersOf(container: TestInstance): Fiber[] {
  const first = container.queryAll(() => true)[0]?.unstable_fiber as Fiber | null | undefined;
  if (!first) return [];
  let top = first;
  while (top.return) top = top.return;
  const fibers: Fiber[] = [];
  const stack: Fiber[] = [top];
  while (stack.length > 0) {
    const fiber = stack.pop() as Fiber;
    fibers.push(fiber);
    if (fiber.sibling) stack.push(fiber.sibling);
    if (fiber.child) stack.push(fiber.child);
  }
  return fibers;
}

/**
 * Every style rendered under the container whose processed key is present with null or undefined,
 * or whose transform is not an array. Empty when Fabric would accept them all. Pass screen.container.
 */
export function fabricStyleProblems(container: TestInstance): string[] {
  const problems = new Set<string>();
  for (const fiber of fibersOf(container)) {
    const style = fiber.memoizedProps?.style as StyleInput | undefined;
    if (style === undefined || style === null) continue;
    for (const { state, style: flat } of stylesOf(style)) {
      for (const key of PROCESSED_KEYS) {
        if (!(key in flat)) continue;
        const value = flat[key];
        const testID = fiber.memoizedProps?.testID;
        const where = `${nameOf(fiber)}${testID ? `#${String(testID)}` : ''} (${state})`;
        if (value === undefined || value === null) problems.add(`${where}: ${key} is ${String(value)}`);
        else if (key === 'transform' && !Array.isArray(value) && typeof value !== 'string') {
          problems.add(`${where}: transform is not an array`);
        }
      }
    }
  }
  return [...problems];
}
