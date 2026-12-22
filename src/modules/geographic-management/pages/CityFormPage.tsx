import React, { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { CreateCityModal } from '../components/CreateCityModal'

export const CityFormPage: React.FC = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const [modalOpen, setModalOpen] = useState(true)
  const [successInfo, setSuccessInfo] = useState<{ title: string; message: string } | null>(null)

  return (
    <PageWrapper>
      <CreateCityModal
        isOpen={modalOpen}
        cityId={id}
        onSelectExistingCity={(existing) => {
          navigate(`/geographic-management/cities/${existing.id}`)
        }}
        onClose={() => {
          setModalOpen(false)
          navigate('/geographic-management/cities')
        }}
        onSuccess={(saved) => {
          setModalOpen(false)
          setSuccessInfo({
            title: id ? 'City Updated Successfully' : 'City Launched Successfully',
            message: `${saved.name} (${saved.code}) configuration has been saved.`,
          })
        }}
      />

      <SuccessModal
        isOpen={Boolean(successInfo)}
        onClose={() => {
          setSuccessInfo(null)
          navigate('/geographic-management/cities')
        }}
        onPrimaryAction={() => {
          setSuccessInfo(null)
          navigate('/geographic-management/cities')
        }}
        title={successInfo?.title}
        message={successInfo?.message}
        primaryButtonText="Go to Cities"
      />
    </PageWrapper>
  )
}

export default CityFormPage
