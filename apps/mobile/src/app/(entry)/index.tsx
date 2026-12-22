import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

export default function WelcomeScreen() {
  const theme = useTheme();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.colors['surface-page'] }]}>
      <View style={{ gap: theme.spacing['space-4'], padding: theme.spacing['space-8'] }}>
        <Text variant="title-xl">{messages.welcome.title}</Text>
        <Text variant="body-lg">{messages.welcome.description}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
