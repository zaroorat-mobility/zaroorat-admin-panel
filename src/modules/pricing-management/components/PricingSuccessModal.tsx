import React from 'react'
import { SuccessModal, type SuccessModalProps } from '@/shared/components/SuccessModal'

export interface PricingSuccessModalProps extends SuccessModalProps {
  /** Legacy aliases kept for TaxationSuccessModal backward compatibility */
  onGoToOverview?: () => void
  onViewConfiguration?: () => void
}

export const PricingSuccessModal: React.FC<PricingSuccessModalProps> = ({
  onClose,
  onPrimaryAction,
  onSecondaryAction,
  onGoToOverview,
  onViewConfiguration,
  title = 'Configuration Saved',
  message = 'Your pricing rule has been saved and activated successfully.',
  primaryButtonText = 'Go to Overview',
  ...rest
}) => (
  <SuccessModal
    onClose={onClose}
    onPrimaryAction={onPrimaryAction ?? onGoToOverview ?? onClose}
    onSecondaryAction={onSecondaryAction ?? onViewConfiguration}
    title={title}
    message={message}
    primaryButtonText={primaryButtonText}
    {...rest}
  />
)

export default PricingSuccessModal
