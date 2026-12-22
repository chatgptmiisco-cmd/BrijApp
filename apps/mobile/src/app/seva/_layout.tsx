import { Stack } from 'expo-router';

/**
 * My Seva stack (NGO directory, profiles, registration / claim, manage, admin review).
 * It stays behind the module flag until the owner applies the seva_directory migration, imports the data and approves release
 * (see docs/SEVA_DIRECTORY.md, "Pending owner tasks"); production keeps the plain "not available" screen until then.
 */
export default function SevaLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
