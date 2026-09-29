import { useEffect, useMemo } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { formatInTimeZone } from 'date-fns-tz'
import { Modal } from '@/components/shared/Modal'
import { DatePickerInput } from '@/components/shared/DatePickerInput'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { PH_TZ } from '@/lib/utils'

const schema = z.object({
  date:  z.string().min(1, 'Date is required'),
  notes: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

interface MarkCompletedModalProps {
  isOpen:            boolean
  onClose:           () => void
  title:             string
  confirmLabel:      string
  notesPlaceholder?: string
  isOwner:           boolean
  onConfirm:         (notes?: string, date?: string) => Promise<void>
}

export function MarkCompletedModal({
  isOpen,
  onClose,
  title,
  confirmLabel,
  notesPlaceholder = 'Add a note (optional)',
  isOwner,
  onConfirm,
}: MarkCompletedModalProps) {
  const todayPH = useMemo(() => formatInTimeZone(new Date(), PH_TZ, 'yyyy-MM-dd'), [])

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { date: todayPH, notes: '' },
  })

  useEffect(() => {
    if (isOpen) reset({ date: todayPH, notes: '' })
  }, [isOpen, todayPH, reset])

  const onSubmit = async (values: FormValues) => {
    const date  = isOwner ? values.date : undefined
    const notes = values.notes?.trim() || undefined
    await onConfirm(notes, date)
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="sm">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">

        {isOwner && (
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              Date
            </Label>
            <Controller
              control={control}
              name="date"
              render={({ field }) => (
                <DatePickerInput
                  value={field.value}
                  onChange={field.onChange}
                  max={todayPH}
                />
              )}
            />
          </div>
        )}

        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
            Notes <span className="font-normal normal-case">{'(optional)'}</span>
          </Label>
          <Input
            {...register('notes')}
            placeholder={notesPlaceholder}
            autoFocus={!isOwner}
          />
        </div>

        <div className="flex gap-2 pt-1">
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            disabled={isSubmitting}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            className="flex-1"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Logging…' : confirmLabel}
          </Button>
        </div>

      </form>
    </Modal>
  )
}
