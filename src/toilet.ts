/**
 * Turns the raw OpenStreetMap tags of a toilet into readable popup rows.
 *
 * The assignment says "costs, opening hours, wheelchair accessibility etc. -
 * if provided", so every field falls back to "Not provided" when the tag is
 * missing in OpenStreetMap.
 */

export interface DetailRow {
  label: string
  value: string
  provided: boolean
}

export interface ToiletDetails {
  title: string
  wheelchair: string
  rows: DetailRow[]
}

export const NOT_PROVIDED = 'Not provided'

type Props = Record<string, unknown>

/** First non-empty value among the given keys (supports truncated shapefile names). */
function pick(props: Props, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const value = props[key]
    if (value === undefined || value === null) continue
    const text = String(value).trim()
    if (text !== '') return text
  }
  return undefined
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1).replace(/_/g, ' ')
}

function formatWheelchair(value: string | undefined): string {
  switch (value) {
    case undefined: return NOT_PROVIDED
    case 'yes': return 'Yes'
    case 'designated': return 'Yes (designated facilities)'
    case 'limited': return 'Limited'
    case 'no': return 'No'
    default: return capitalise(value)
  }
}

function formatFee(fee: string | undefined, charge: string | undefined): string {
  if (fee === 'no') return 'Free'
  if (fee === 'yes') return charge ? `Paid (${charge})` : 'Paid'
  if (fee) return capitalise(fee)
  if (charge) return charge
  return NOT_PROVIDED
}

function formatAccess(value: string | undefined): string {
  switch (value) {
    case undefined: return NOT_PROVIDED
    case 'yes':
    case 'public': return 'Public'
    case 'customers': return 'Customers only'
    case 'permissive': return 'Public (permissive)'
    case 'private': return 'Private'
    default: return capitalise(value)
  }
}

function formatGender(props: Props): string {
  const kinds: string[] = []
  if (pick(props, 'unisex') === 'yes') kinds.push('Unisex')
  if (pick(props, 'male') === 'yes') kinds.push('Men')
  if (pick(props, 'female') === 'yes') kinds.push('Women')
  return kinds.length > 0 ? kinds.join(', ') : NOT_PROVIDED
}

function formatChangingTable(value: string | undefined): string {
  if (value === undefined) return NOT_PROVIDED
  if (value === 'yes') return 'Available'
  if (value === 'no') return 'Not available'
  return capitalise(value)
}

export function describeToilet(props: Props): ToiletDetails {
  const wheelchair = formatWheelchair(pick(props, 'wheelchair'))

  const rows: DetailRow[] = [
    { label: 'Costs', value: formatFee(pick(props, 'fee'), pick(props, 'charge')) },
    { label: 'Opening hours', value: pick(props, 'opening_hours', 'opening_ho') ?? NOT_PROVIDED },
    { label: 'Wheelchair accessible', value: wheelchair },
    { label: 'Access', value: formatAccess(pick(props, 'access')) },
    { label: 'Suitable for', value: formatGender(props) },
    { label: 'Baby changing table', value: formatChangingTable(pick(props, 'changing_table', 'changing_ta')) },
    { label: 'Operator', value: pick(props, 'operator') ?? NOT_PROVIDED },
  ].map((row) => ({ ...row, provided: row.value !== NOT_PROVIDED }))

  return {
    title: pick(props, 'name') ?? 'Public toilet',
    wheelchair,
    rows,
  }
}
