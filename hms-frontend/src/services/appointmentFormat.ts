export const label = (value: string) => value.toLowerCase().replaceAll('_',' ').replace(/\b\w/g, c => c.toUpperCase())
export const money = (amount: number) => new Intl.NumberFormat('en-IN',{ style:'currency',currency:'INR' }).format(Number(amount ?? 0))
export const dateInZone = (date: Date, timezone: string) => new Intl.DateTimeFormat('en-CA',{ timeZone: timezone,year:'numeric',month:'2-digit',day:'2-digit' }).format(date)
export const timeInZone = (date: string, timezone: string) => new Intl.DateTimeFormat('en-IN',{ timeZone: timezone,hour:'2-digit',minute:'2-digit' }).format(new Date(date))
export const displayDate = (date: string, timezone: string) => new Intl.DateTimeFormat('en-IN',{ timeZone: timezone,day:'numeric',month:'short',year:'numeric' }).format(new Date(date))
export function age(dob: string | null, date: string) {
  if (!dob) return '—'
  const [y,m,d] = dob.split('-').map(Number), [cy,cm,cd] = date.slice(0,10).split('-').map(Number)
  return String(cy-y-(cm<m || (cm===m && cd<d) ? 1 : 0))
}
export function csvCell(value: unknown) {
  let text=String(value ?? '')
  if (/^[\s]*[=+@-]/.test(text)) text=`'${text}`
  return `"${text.replaceAll('"','""')}"`
}
