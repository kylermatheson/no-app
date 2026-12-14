import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { repo } from '../src/data';
import { Button, Text } from '../src/ui/components';
import { strings } from '../src/ui/strings';
import { useColors } from '../src/ui/theme';
import { font, radius, space, type } from '../src/ui/tokens';

/** One-step slip sheet: an optional note and "Log it". No red, no reset. */
export default function SlipSheet() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [note, setNote] = useState('');

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const log = () => {
    repo.logSlip(note.trim() || null);
    close();
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end' }}>
      <Pressable
        accessibilityLabel={strings.slip.cancel}
        onPress={close}
        style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(26,43,51,0.3)' }]}
      />
      <View
        style={{
          backgroundColor: c.background,
          borderTopLeftRadius: radius.lg,
          borderTopRightRadius: radius.lg,
          padding: space.lg,
          paddingBottom: insets.bottom + space.lg,
          gap: space.md,
          width: '100%',
          maxWidth: 560,
          alignSelf: 'center',
        }}
      >
        <Text variant="label">{strings.slip.title}</Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder={strings.slip.notePlaceholder}
          placeholderTextColor={c.textMuted}
          multiline
          maxLength={500}
          style={{
            ...type.body,
            fontFamily: font.family,
            color: c.text,
            minHeight: 88,
            padding: space.md,
            borderRadius: radius.md,
            backgroundColor: c.surface,
            textAlignVertical: 'top',
          }}
        />
        <Button label={strings.slip.confirm} onPress={log} />
        <Button label={strings.slip.cancel} kind="quiet" onPress={close} />
      </View>
    </KeyboardAvoidingView>
  );
}
