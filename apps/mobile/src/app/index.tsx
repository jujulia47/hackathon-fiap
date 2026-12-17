import { CORE_VERSION } from '@hackathon/core';
import { colors, radius, size, spacing, textStyles } from '@hackathon/tokens';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { messages } from '@/messages/pt-BR';

const theme = colors.light;
const titleStyle = textStyles['title-xl'];
const bodyStyle = textStyles.body;
const captionStyle = textStyles.caption;

export default function HomeScreen() {
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>
          {messages.home.title}
        </Text>
        <Text style={styles.description}>{messages.home.description}</Text>
        <View style={styles.swatches}>
          <View style={[styles.swatch, styles.primary]} />
          <View style={[styles.swatch, styles.forest]} />
          <View style={[styles.swatch, styles.gold]} />
        </View>
        <Text style={styles.coreVersion}>
          {messages.home.coreVersion} {CORE_VERSION}
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme['surface-page'],
  },
  content: {
    gap: spacing['space-6'],
    padding: spacing['space-8'],
  },
  title: {
    color: theme.ink,
    fontSize: titleStyle.fontSize,
    lineHeight: titleStyle.lineHeight,
    fontWeight: titleStyle.fontWeight,
  },
  description: {
    color: theme.ink,
    fontSize: bodyStyle.fontSize,
    lineHeight: bodyStyle.lineHeight,
    fontWeight: bodyStyle.fontWeight,
  },
  swatches: {
    flexDirection: 'row',
    gap: spacing['space-4'],
  },
  swatch: {
    width: size['tap-target'],
    height: size['tap-target'],
    borderRadius: radius['radius-md'],
  },
  coreVersion: {
    color: theme['ink-muted'],
    fontSize: captionStyle.fontSize,
    lineHeight: captionStyle.lineHeight,
    fontWeight: captionStyle.fontWeight,
  },
  primary: { backgroundColor: theme.primary },
  forest: { backgroundColor: theme.forest },
  gold: { backgroundColor: theme.gold },
});
