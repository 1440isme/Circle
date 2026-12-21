import React, { createContext, useContext } from 'react';
import { StyleSheet, Text as NativeText, TextInput as NativeTextInput } from 'react-native';

export const UserTypographyContext = createContext(false);

const styles = StyleSheet.create({
  inter: { fontFamily: 'Inter' },
});

export type TextHandle = React.ElementRef<typeof NativeText>;
export function Text({ style, ...props }: React.ComponentProps<typeof NativeText>) {
  const hasInter = useContext(UserTypographyContext);
  return <NativeText {...props} style={hasInter ? [styles.inter, style] : style} />;
}

export type TextInputHandle = React.ElementRef<typeof NativeTextInput>;
export function TextInput({ style, ...props }: React.ComponentProps<typeof NativeTextInput>) {
  const hasInter = useContext(UserTypographyContext);
  return <NativeTextInput {...props} style={hasInter ? [styles.inter, style] : style} />;
}
