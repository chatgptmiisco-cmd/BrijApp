import { StyleSheet, TextInput, View, type KeyboardTypeOptions } from 'react-native';
import { fontFamilyFor } from '@/theme/fonts';
import { radius, fontSizes, spacing } from '@mera-braj/design-tokens';
import { AppText, useTextScale } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';

interface FormInputProps {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  error?: string | undefined;
  keyboardType?: KeyboardTypeOptions;
  maxLength?: number;
  placeholder?: string;
  /** Digits only (strips everything else as the user types). */
  numeric?: boolean;
  autoFocus?: boolean;
  multiline?: boolean;
  /** Marks the field as required with a red asterisk after its label. */
  required?: boolean;
}

/** Labelled text field with an accessible, non-colour-only error message. */
export function FormInput({
  label,
  value,
  onChangeText,
  error,
  keyboardType,
  maxLength,
  placeholder,
  numeric,
  autoFocus,
  multiline,
  required,
}: FormInputProps) {
  const { colors, language } = useTheme();
  const scale = useTextScale();
  return (
    <View style={styles.wrap}>
      <AppText variant="small" weight="semibold">
        {label}
        {required ? (
          <AppText variant="small" weight="semibold" color="error">
            {' *'}
          </AppText>
        ) : null}
      </AppText>
      <TextInput
        value={value}
        onChangeText={(text) => onChangeText(numeric ? text.replace(/\D/g, '') : text)}
        keyboardType={numeric ? 'number-pad' : keyboardType}
        maxLength={maxLength}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        autoFocus={autoFocus}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        accessibilityLabel={label}
        aria-required={required}
        accessibilityHint={error}
        allowFontScaling={false}
        style={[
          styles.input,
          multiline ? { minHeight: 120 } : null,
          {
            color: colors.text,
            backgroundColor: colors.card,
            borderColor: error ? colors.error : colors.border,
            borderWidth: error ? 2 : 1,
            fontFamily: fontFamilyFor(language, 'regular'),
            fontSize: Math.round(fontSizes.body * scale),
          },
        ]}
      />
      {error ? (
        <AppText variant="small" color="error" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  input: {
    minHeight: 52,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
});
