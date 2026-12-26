import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';
import { Pressable, View } from 'react-native';

import { fabricStyleProblems } from '@/testing/fabric-styles';

describe('fabricStyleProblems', () => {
  it('flags a transform that is undefined or null, released or pressed', async () => {
    await render(
      <View>
        <Pressable testID="card" style={({ pressed }) => ({ transform: pressed ? [{ translateY: 1 }] : undefined })} />
        <View testID="plain" style={{ transform: null as never }} />
      </View>,
    );
    const problems = fabricStyleProblems(screen.container);
    expect(problems).toEqual(
      expect.arrayContaining([expect.stringMatching(/#card \(released\): transform is undefined/), expect.stringMatching(/#plain \(static\): transform is null/)]),
    );
    expect(problems.some((problem) => problem.includes('(pressed)'))).toBe(false);
  });

  it('accepts a transform array, a style without it, and a key left out when not pressed', async () => {
    await render(
      <View>
        <Pressable style={({ pressed }) => ({ ...(pressed ? { transform: [{ translateY: 1 }] } : {}) })} />
        <View style={[{ transform: [{ scale: 1 }] }, false, null]} />
        <View style={{ aspectRatio: 2 }} />
      </View>,
    );
    expect(fabricStyleProblems(screen.container)).toEqual([]);
  });
});
