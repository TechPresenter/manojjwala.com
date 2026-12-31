'use client'
import { PhoneInput as Base, type PhoneProps } from '@/components/site/phone'

/** The website's phone field in the look of the admin. `value` and `onChange` use one string such as +919000000000. */
export const PhoneInput = (p: Omit<PhoneProps, 'skin'>) => <Base skin="admin" {...p} />
