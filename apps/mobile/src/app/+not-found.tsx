import { useRouter } from 'expo-router';
import { SearchX } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppScreen } from '@/components/AppScreen';
import { EmptyState } from '@/components/States';

/** Unknown or blocked deep link: a calm explanation and a way home — never a blank screen. */
export default function NotFound() {
  const router = useRouter();
  const { t } = useTranslation();
  return (
    <AppScreen>
      <EmptyState
        icon={SearchX}
        title={t('states.unavailableTitle')}
        body={t('states.unavailableBody')}
        action={{ label: t('nav.home'), onPress: () => router.replace('/') }}
      />
    </AppScreen>
  );
}
