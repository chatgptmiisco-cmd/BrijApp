import { ManageScreen } from '@/features/seva/SevaManageScreens';
import { SevaWebFrame } from '@/features/seva/SevaWebScreens';

export default function Screen() {
  return (
    <SevaWebFrame maxWidth={960}>
      <ManageScreen />
    </SevaWebFrame>
  );
}
