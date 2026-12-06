import type { UseFormRegister, Control, UseFormSetValue, UseFormWatch } from 'react-hook-form'
import { Controller } from 'react-hook-form'
import { SectionCard } from '@/shared/components/executive'
import { Input } from '@/shared/components/ui/Input'
import CustomSelect from '@/shared/components/ui/CustomSelect'
import { useVehicleTypes, vehicleTypeLabel } from '@/modules/geographic-management/hooks/useVehicleTypes'
import { Car } from 'lucide-react'
import {
  FUEL_TYPE_OPTIONS,
  sanitizeDigits,
  sanitizeRegistrationPlate,
  type DriverKycFormData,
} from '../../schemas'

interface VehicleInfoStepProps {
  register: UseFormRegister<DriverKycFormData>
  control: Control<DriverKycFormData>
  setValue: UseFormSetValue<DriverKycFormData>
  watch: UseFormWatch<DriverKycFormData>
  errors: any
}

function inferCoarseVehicleType(code?: string | null, name?: string | null): 'cab' | 'auto' | 'bike' | 'carpool' {
  const token = `${code || ''} ${name || ''}`.toLowerCase()
  if (token.includes('bike') || token.includes('moto') || token.includes('scoot')) return 'bike'
  if (token.includes('auto')) return 'auto'
  if (token.includes('carpool') || token.includes('pool') || token.includes('shuttle')) return 'carpool'
  return 'cab'
}

export const VehicleInfoStep: React.FC<VehicleInfoStepProps> = ({
  register,
  control,
  setValue,
  watch,
  errors,
}) => {
  const { data: catalogTypes = [], isLoading: typesLoading } = useVehicleTypes()
  const activeTypes = catalogTypes.filter((t) => t.isActive)
  const selectedTypeId = watch('vehicleTypeId')

  return (
    <SectionCard
      title="Vehicle Specifications"
      subtitle="Select the catalog vehicle type and enter asset registration, fuel type, make/model, and capacities."
      icon={<Car className="w-4 h-4" />}
      bodyClassName="p-5 sm:p-6 space-y-6"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Controller
          name="vehicleTypeId"
          control={control}
          render={({ field }) => (
            <CustomSelect
              label="Vehicle Catalog Type *"
              placeholder={typesLoading ? 'Loading vehicle types...' : 'Select vehicle type'}
              options={activeTypes.map((vt) => ({
                label: `${vehicleTypeLabel(vt)}${vt.passengerCapacity ? ` (${vt.passengerCapacity} seats)` : ''}`,
                value: vt.id,
              }))}
              value={field.value || ''}
              onChange={(val) => {
                field.onChange(val)
                const matched = activeTypes.find((vt) => vt.id === val)
                if (matched) {
                  const coarse = inferCoarseVehicleType(matched.code, matched.name)
                  setValue('vehicleType', coarse, { shouldValidate: true, shouldDirty: true })
                  setValue('vehicleCategory', vehicleTypeLabel(matched), {
                    shouldValidate: true,
                    shouldDirty: true,
                  })
                  const defaultSeats =
                    matched.passengerCapacity && matched.passengerCapacity > 0
                      ? matched.passengerCapacity
                      : coarse === 'bike'
                        ? 1
                        : coarse === 'auto'
                          ? 3
                          : 4
                  setValue('seatCapacity', defaultSeats, { shouldValidate: true, shouldDirty: true })
                }
              }}
              error={errors.vehicleTypeId?.message}
            />
          )}
        />

        <Controller
          name="vehicleType"
          control={control}
          render={({ field }) => (
            <CustomSelect
              label="Vehicle Type Class *"
              placeholder="Select vehicle type"
              options={[
                { label: 'Bike (2-Wheeler)', value: 'bike' },
                { label: 'Auto (3-Wheeler)', value: 'auto' },
                { label: 'Cab (4-Wheeler Car)', value: 'cab' },
                { label: 'Carpool (Multi-Seat Van)', value: 'carpool' },
              ]}
              value={field.value || ''}
              onChange={field.onChange}
              disabled={Boolean(selectedTypeId && activeTypes.length > 0)}
              error={errors.vehicleType?.message}
            />
          )}
        />

        <Input
          label="Vehicle Category Class *"
          placeholder="e.g. Hatchback, Sedan, Cargo Auto, Electric Bike"
          error={errors.vehicleCategory?.message}
          {...register('vehicleCategory')}
        />

        <Controller
          name="fuelType"
          control={control}
          render={({ field }) => (
            <CustomSelect
              label="Fuel Type *"
              placeholder="Select fuel type"
              options={FUEL_TYPE_OPTIONS.map((f) => ({ label: f, value: f }))}
              value={field.value || ''}
              onChange={field.onChange}
              error={errors.fuelType?.message}
            />
          )}
        />

        <Input
          label="Brand / Make *"
          placeholder="e.g. Bajaj, Maruti Suzuki, Honda"
          error={errors.brand?.message}
          {...register('brand')}
        />

        <Input
          label="Model Variant *"
          placeholder="e.g. Swift Dzire, RE Maxima, Activa 6G"
          error={errors.model?.message}
          {...register('model')}
        />

        <Input
          label="Exterior Color *"
          placeholder="e.g. Yellow-Black, White, Crimson Red"
          error={errors.color?.message}
          {...register('color')}
        />

        <Controller
          name="registrationNumber"
          control={control}
          render={({ field }) => (
            <Input
              label="Registration Plate Number *"
              placeholder="e.g. JK01AB1234"
              className="uppercase"
              maxLength={15}
              value={field.value ?? ''}
              onChange={(e) => field.onChange(sanitizeRegistrationPlate(e.target.value))}
              onBlur={field.onBlur}
              error={errors.registrationNumber?.message}
            />
          )}
        />

        <Controller
          name="manufacturingYear"
          control={control}
          render={({ field }) => (
            <Input
              label="Manufacturing Year *"
              placeholder="e.g. 2021"
              inputMode="numeric"
              maxLength={4}
              value={field.value ?? ''}
              onChange={(e) => field.onChange(sanitizeDigits(e.target.value, 4))}
              onBlur={field.onBlur}
              error={errors.manufacturingYear?.message}
            />
          )}
        />

        <Controller
          name="seatCapacity"
          control={control}
          render={({ field }) => (
            <Input
              label="Seats Capacity *"
              placeholder="e.g. 4"
              inputMode="numeric"
              maxLength={2}
              value={field.value ?? ''}
              onChange={(e) => field.onChange(sanitizeDigits(e.target.value, 2))}
              onBlur={field.onBlur}
              error={errors.seatCapacity?.message}
            />
          )}
        />
      </div>
    </SectionCard>
  )
}
