import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useTheme } from '../../theme/useTheme';
import Dialog from './Dialog';
import {
  IDENTITY_NOT_VERIFIED_MESSAGE,
  ID_RESUBMISSION_MESSAGE,
} from '../../utils/verification';

interface IdentityNotVerifiedDialogProps {
  visible: boolean;
  onClose: () => void;
  needsResubmission?: boolean;
  onResubmit?: () => void;
}

export default function IdentityNotVerifiedDialog({
  visible,
  onClose,
  needsResubmission,
  onResubmit,
}: IdentityNotVerifiedDialogProps) {
  const { colors } = useTheme();

  return (
    <Dialog
      visible={visible}
      title={needsResubmission ? 'Re-upload required' : 'Verification required'}
      onClose={onClose}
    >
      <Text style={{ color: colors.textSecondary, fontSize: 15, lineHeight: 22 }}>
        {needsResubmission ? ID_RESUBMISSION_MESSAGE : IDENTITY_NOT_VERIFIED_MESSAGE}
      </Text>
      {needsResubmission && onResubmit ? (
        <View className="mt-5 gap-2.5">
          <TouchableOpacity
            onPress={() => {
              onClose();
              onResubmit();
            }}
            activeOpacity={0.85}
            style={{ backgroundColor: colors.primary }}
            className="items-center rounded-xl py-3.5"
          >
            <Text className="font-bold text-white">Re-upload ID</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onClose} activeOpacity={0.85} className="items-center py-2">
            <Text style={{ color: colors.textTertiary, fontWeight: '600' }}>Later</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity
          onPress={onClose}
          activeOpacity={0.85}
          style={{ backgroundColor: colors.primary }}
          className="mt-5 items-center rounded-xl py-3.5"
        >
          <Text className="font-bold text-white">OK</Text>
        </TouchableOpacity>
      )}
    </Dialog>
  );
}
