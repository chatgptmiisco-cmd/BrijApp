import { Pencil } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { spacing } from '@mera-braj/design-tokens';
import { BottomSheet } from '@/components/BottomSheet';
import { PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { FormInput } from '@/components/FormInput';
import { ListRow } from '@/components/ListGroup';
import { useToast } from '@/components/Toast';
import { useSankalpStore } from '@/stores/sankalp-store';
import { type GoalDefinition } from './sankalp-logic';

/** Edit a goal's name and target. Its type and schedule stay fixed so past entries keep their meaning. */
export function EditGoalControl({ goal }: { goal: GoalDefinition }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(goal.title);
  const [target, setTarget] = useState(String(goal.target));
  const [busy, setBusy] = useState(false);

  const show = () => {
    setTitle(goal.title);
    setTarget(String(goal.target));
    setOpen(true);
  };

  const save = async () => {
    setBusy(true);
    try {
      const result = await useSankalpStore.getState().editGoal(goal.id, title, Number(target));
      if (result === 'ok') {
        setOpen(false);
        toast.show(t('ui.goalSaved'), 'success');
      } else {
        toast.show(t(result === 'invalid' ? 'ui.goalInvalid' : 'ui.goalSaveFailed'), 'error');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <ListRow icon={Pencil} title={t('ui.goalEdit')} onPress={show} />
      <BottomSheet visible={open} onClose={() => setOpen(false)} title={t('ui.goalEdit')}>
        <View style={{ gap: spacing.md }}>
          <FormInput label={t('sankalp.fieldName')} value={title} onChangeText={setTitle} maxLength={120} />
          {goal.kind !== 'binary' ? (
            <FormInput label={t('sankalp.fieldTarget')} value={target} onChangeText={setTarget} numeric maxLength={7} />
          ) : null}
          <PrimaryButton label={t('ui.goalSaveCta')} loading={busy} onPress={() => void save()} />
          <SecondaryButton label={t('common.cancel')} onPress={() => setOpen(false)} />
        </View>
      </BottomSheet>
    </>
  );
}
