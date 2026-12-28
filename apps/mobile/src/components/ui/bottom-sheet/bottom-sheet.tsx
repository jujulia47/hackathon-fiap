import { type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { messages } from '@/messages/pt-BR';
import { useReducedMotion, useTheme } from '@/theme/theme-provider';

export type BottomSheetProps = {
  visible: boolean;
  /** Short: what the sheet asks ("Ainda dá tempo. Quer escolher outro horário?"). Read first. */
  title: string;
  onClose: () => void;
  /** The last button's text: "Cancelar" unless told otherwise. */
  closeLabel?: string;
  children: ReactNode;
  testID?: string;
};

/**
 * BottomSheet (docs/design-system/components/BottomSheet): rises from the bottom for quick choices
 * without leaving the screen. The handle on top, a short title, large options (48dp+) and "Cancelar"
 * at the end; closes on the button, on the scrim and on the back button. Modal for the screen reader
 * (only the sheet is read); no slide with reduced motion. Dragging down is left out: the button and
 * the scrim close it, so nothing depends on a gesture.
 */
export function BottomSheet({ visible, title, onClose, closeLabel = messages.ui.cancel, children, testID }: BottomSheetProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  return (
    <Modal visible={visible} transparent animationType={reducedMotion ? 'none' : 'slide'} onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        {/* The scrim closes too; for the screen reader the button does (it is not a second button). */}
        <Pressable
          testID={testID ? `${testID}-scrim` : undefined}
          onPress={onClose}
          importantForAccessibility="no"
          accessibilityElementsHidden
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: theme.colors.scrim }}
        />
        <SafeAreaView
          edges={['bottom']}
          testID={testID}
          accessibilityViewIsModal
          style={{
            maxHeight: '90%',
            borderTopLeftRadius: theme.radius['radius-lg'],
            borderTopRightRadius: theme.radius['radius-lg'],
            borderWidth: theme.borderWidth['border-thin'],
            borderColor: theme.colors.line,
            backgroundColor: theme.colors['surface-card'],
          }}
        >
          <ScrollView contentContainerStyle={{ gap: theme.spacing['space-4'], padding: theme.spacing['space-6'] }}>
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{
                alignSelf: 'center',
                width: theme.spacing['space-12'],
                height: theme.spacing['space-1'],
                borderRadius: theme.radius['radius-pill'],
                backgroundColor: theme.colors['line-strong'],
              }}
            />
            <Text variant="title-lg" accessibilityRole="header">
              {title}
            </Text>
            {children}
            <Button variant="ghost" block onPress={onClose}>
              {closeLabel}
            </Button>
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
