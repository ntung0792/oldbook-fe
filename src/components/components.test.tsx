import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { ConditionBar } from './ConditionBar.tsx'
import { TextField } from './Field.tsx'
import { OrderStatusLabel, PaymentStatusLabel } from './Status.tsx'

test('connects a field to its label and error', () => {
  render(<TextField label="Số điện thoại" hint="Dùng để giao hàng" error="Nhập 10 chữ số" />)
  const input = screen.getByLabelText('Số điện thoại')
  expect(input).toBeInvalid()
  expect(input).toHaveAccessibleDescription('Nhập 10 chữ số')
  expect(screen.queryByText('Dùng để giao hàng')).not.toBeInTheDocument()
})

test('marks an optional field and shows its hint', () => {
  render(<TextField label="Email" hint="Ví dụ: ten@example.com" optional />)
  expect(screen.getByLabelText('Email (không bắt buộc)')).toHaveAccessibleDescription('Ví dụ: ten@example.com')
})

test('names conditions and statuses in words', () => {
  render(
    <>
      <ConditionBar value="WORN" />
      <OrderStatusLabel value="NEW" />
      <PaymentStatusLabel value="PAID" />
    </>,
  )
  expect(screen.getByText('Cũ nhiều')).toBeInTheDocument()
  expect(screen.getByText('Chờ xác nhận')).toBeInTheDocument()
  expect(screen.getByText('Đã thanh toán')).toBeInTheDocument()
})
