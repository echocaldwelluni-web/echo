// Field definitions for the onboarding form.
// `span: 2` makes a field take the full row; otherwise it occupies one column.
export const ONBOARDING_FIELDS = [
  { name: 'phone_number', label: 'Phone number', type: 'tel', placeholder: '+1 555 123 4567', span: 1, autoComplete: 'tel' },
  { name: 'date_of_birth', label: 'Date of birth', type: 'date', span: 1, autoComplete: 'bday' },
  { name: 'address', label: 'Street address', type: 'text', placeholder: '123 Main Street', span: 2, autoComplete: 'street-address' },
  { name: 'city', label: 'City', type: 'text', placeholder: 'San Francisco', span: 1, autoComplete: 'address-level2' },
  { name: 'state', label: 'State / Province', type: 'text', placeholder: 'California', span: 1, autoComplete: 'address-level1' },
  { name: 'zip_code', label: 'ZIP / Postal code', type: 'text', placeholder: '94105', span: 1, autoComplete: 'postal-code' },
  { name: 'country', label: 'Country', type: 'text', placeholder: 'United States', span: 1, autoComplete: 'country-name' },
]

export const EMPTY_FORM = ONBOARDING_FIELDS.reduce((acc, f) => {
  acc[f.name] = ''
  return acc
}, {})

// Returns an errors object keyed by field name (empty object = valid).
export function validateForm(values) {
  const errors = {}

  for (const field of ONBOARDING_FIELDS) {
    const value = (values[field.name] || '').trim()
    if (!value) {
      errors[field.name] = `${field.label} is required`
    }
  }

  if (values.date_of_birth) {
    const dob = new Date(values.date_of_birth)
    if (dob > new Date()) {
      errors.date_of_birth = 'Date of birth cannot be in the future'
    }
  }

  if (values.phone_number && values.phone_number.replace(/\D/g, '').length < 7) {
    errors.phone_number = 'Enter a valid phone number'
  }

  return errors
}
