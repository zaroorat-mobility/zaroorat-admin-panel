import React, { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { CreateSurgeZoneModal } from '../components/CreateSurgeZoneModal'

export const SurgeZoneFormPage: React.FC = () => {
  const navigate = useNavigate()
  const [modalOpen, setModalOpen] = useState(true)
  const [successOpen, setSuccessOpen] = useState(false)

  return (
    <PageWrapper>
      <CreateSurgeZoneModal
        isOpen={modalOpen}
        isStandalonePage={true}
        onClose={() => {
          setModalOpen(false)
          navigate('/geographic-management/surge-zones')
        }}
        onSuccess={() => {
          setModalOpen(false)
          setSuccessOpen(true)
        }}
      />

      <SuccessModal
        isOpen={successOpen}
        onClose={() => {
          setSuccessOpen(false)
          navigate('/geographic-management/surge-zones')
        }}
        onPrimaryAction={() => {
          setSuccessOpen(false)
          navigate('/geographic-management/surge-zones')
        }}
        title="Surge Zone Created"
        message="Surge zone boundary and configuration have been saved."
        primaryButtonText="Go to Surge Zones"
      />
    </PageWrapper>
  )
}

export const SurgeZoneEditPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [modalOpen, setModalOpen] = useState(true)
  const [successOpen, setSuccessOpen] = useState(false)

  return (
    <PageWrapper>
      <CreateSurgeZoneModal
        isOpen={modalOpen}
        isStandalonePage={true}
        zoneId={id}
        onClose={() => {
          setModalOpen(false)
          navigate('/geographic-management/surge-zones')
        }}
        onSuccess={() => {
          setModalOpen(false)
          setSuccessOpen(true)
        }}
      />

      <SuccessModal
        isOpen={successOpen}
        onClose={() => {
          setSuccessOpen(false)
          navigate('/geographic-management/surge-zones')
        }}
        onPrimaryAction={() => {
          setSuccessOpen(false)
          navigate('/geographic-management/surge-zones')
        }}
        title="Surge Zone Updated"
        message="Surge zone geometry and settings have been updated."
        primaryButtonText="Go to Surge Zones"
      />
    </PageWrapper>
  )
}
