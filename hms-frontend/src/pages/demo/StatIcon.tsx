import { Activity, BedDouble, Boxes, CalendarDays, CircleAlert, CircleCheck, Clock3, FileText, Pill, Stethoscope, UsersRound, Wallet } from 'lucide-react'

export default function StatIcon({label}:{label:string}) {
  const text=label.toLowerCase()
  const Icon=/revenue|sales|billing|collection|fee|payment|refund|invoice/.test(text)?Wallet
    :/patient|doctor|consultant|staff/.test(text)?UsersRound
    :/bed|room|occupancy|admission/.test(text)?BedDouble
    :/medicine|pharmacy|dispens/.test(text)?Pill
    :/stock|inventory/.test(text)?Boxes
    :/expired|urgent|absent|cancel|no show/.test(text)?CircleAlert
    :/pending|waiting|progress|soon/.test(text)?Clock3
    :/completed|available|active|collected|paid/.test(text)?CircleCheck
    :/appointment|schedule|today/.test(text)?CalendarDays
    :/prescription|order|report|draft/.test(text)?FileText
    :/consultation|opd|visit/.test(text)?Stethoscope:Activity
  const color=Icon===Wallet?'amber':Icon===UsersRound?'blue':Icon===BedDouble?'violet':Icon===Pill?'green':Icon===Boxes?'orange':Icon===CircleAlert?'red':Icon===Clock3?'amber':Icon===CircleCheck?'green':Icon===CalendarDays?'blue':Icon===FileText?'violet':Icon===Stethoscope?'teal':'cyan'
  return <span className="stat-card-icon" data-icon-color={color} aria-hidden="true"><Icon size={20} strokeWidth={1.8}/></span>
}
