import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, useFonts } from '@expo-google-fonts/inter';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { Fragment, useEffect } from 'react';
import { Platform } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';

import { useAuthListener } from '@/features/auth/store';
import { useChatSync } from '@/features/chat/remote';
import { usePushNotifications } from '@/features/notifications/push';
import { usePeopleLoader } from '@/features/people/store';
import { colors, fonts } from '@/theme';

SplashScreen.preventAutoHideAsync();

// Android draws the app behind the keyboard (edge to edge), so the window no longer shrinks when the
// keyboard opens. react-native-keyboard-controller tracks the keyboard there. iOS keeps its own
// handling (automaticallyAdjustKeyboardInsets, KeyboardAvoidingView), unchanged.
const KeyboardRoot = Platform.OS === 'android' ? KeyboardProvider : Fragment;

export default function RootLayout() {
  const [loaded] = useFonts({ Fraunces_600SemiBold, Inter_400Regular, Inter_500Medium, Inter_600SemiBold });
  useAuthListener();
  usePeopleLoader();
  useChatSync();
  usePushNotifications(loaded);

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);

  if (!loaded) return null;

  return (
    <KeyboardRoot>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.cream },
          headerShadowVisible: false,
          headerTintColor: colors.navy,
          headerTitleStyle: { fontFamily: fonts.bodySemiBold, color: colors.navy },
          headerBackButtonDisplayMode: 'minimal',
          // Android puts titles on the left, where they collide with headerLeft
          // buttons (Messages on the matches screen); centre them as on iOS.
          headerTitleAlign: 'center',
          contentStyle: { backgroundColor: colors.cream },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding/role" options={{ title: '' }} />
        <Stack.Screen name="onboarding/about" options={{ title: 'About you' }} />
        <Stack.Screen name="onboarding/needs" options={{ title: 'What you need' }} />
        <Stack.Screen name="onboarding/host" options={{ title: 'Your room' }} />
        <Stack.Screen name="onboarding/living" options={{ title: 'Living together' }} />
        <Stack.Screen name="onboarding/lifestyle" options={{ title: 'Your lifestyle' }} />
        <Stack.Screen name="account/create" options={{ title: '' }} />
        <Stack.Screen name="sign-in" options={{ title: 'Sign in' }} />
        <Stack.Screen name="account/reset" options={{ title: '' }} />
        <Stack.Screen name="account/code" options={{ title: '' }} />
        <Stack.Screen name="account/index" options={{ title: 'Account' }} />
        <Stack.Screen name="account/photos" options={{ title: 'Photos' }} />
        <Stack.Screen name="account/roomie" options={{ title: 'Roomie' }} />
        <Stack.Screen name="account/flat-photos" options={{ title: 'Photos of the flat' }} />
        <Stack.Screen name="account/music" options={{ title: 'Your music' }} />
        <Stack.Screen name="profile/[id]" options={{ title: '' }} />
        <Stack.Screen name="pass" options={{ title: '', presentation: 'modal' }} />
        <Stack.Screen name="host-pass" options={{ title: 'Host pass' }} />
        <Stack.Screen name="chats" options={{ title: 'Messages' }} />
        <Stack.Screen name="chat/[id]" options={{ title: '' }} />
        <Stack.Screen name="group/[id]" options={{ title: '' }} />
        <Stack.Screen
          name="matches"
          options={{ title: 'Your matches', headerBackVisible: false, gestureEnabled: false }}
        />
      </Stack>
    </KeyboardRoot>
  );
}
