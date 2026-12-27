import { RecordScreen } from '@/features/bhajan/RecordScreen';
import { BhajanWebFrame } from '@/features/bhajan/BhajanWebScreens';

/** Recording needs the microphone: the phone screen, held in a readable column. */
export default function RecordWeb() {
  return (
    <BhajanWebFrame>
      <RecordScreen />
    </BhajanWebFrame>
  );
}
