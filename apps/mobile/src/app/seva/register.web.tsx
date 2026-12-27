import { RegisterScreen } from '@/features/seva/SevaManageScreens';
import { SevaWebFrame } from '@/features/seva/SevaWebScreens';

export default function Screen() {
  return (
    <SevaWebFrame>
      <RegisterScreen />
    </SevaWebFrame>
  );
}
