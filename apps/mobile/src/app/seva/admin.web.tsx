import { AdminScreen } from '@/features/seva/SevaManageScreens';
import { SevaWebFrame } from '@/features/seva/SevaWebScreens';

export default function Screen() {
  return (
    <SevaWebFrame maxWidth={1080}>
      <AdminScreen />
    </SevaWebFrame>
  );
}
