import { type ReactNode } from 'react';
import { WebDialog } from '@/web/ui/WebDialog';

interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}

/** Browser version of the phone bottom sheet: a centred dialog on desktop and tablet, a bottom sheet on a phone-sized window. Same props. */
export function BottomSheet({ visible, onClose, title, children }: BottomSheetProps) {
  return (
    <WebDialog visible={visible} onClose={onClose} title={title}>
      {children}
    </WebDialog>
  );
}
