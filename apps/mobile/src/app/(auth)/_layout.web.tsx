import { Stack } from 'expo-router';
import { GateLayout } from '@/web/shell/GateLayout.web';

export default function AuthLayout() {
  return (
    <GateLayout>
      <Stack screenOptions={{ headerShown: false, animation: 'fade' }} />
    </GateLayout>
  );
}
