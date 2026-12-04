import React from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { PromotionsListPage } from './PromotionsListPage'

export const PromotionFormPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  return (
    <PromotionsListPage
      initialCreate={!id}
      initialEditId={id}
      onFormModalClose={() => navigate('/promotions-management/promotions')}
    />
  )
}

export default PromotionFormPage
