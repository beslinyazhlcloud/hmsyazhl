export function canSeeModule(label: string, roles: string[]): boolean {
  const normalized = roles.map(role => role.replace(/^ROLE_/, '').toUpperCase())
  if (normalized.some(role => ['SUPER_ADMIN', 'HOSPITAL_ADMIN', 'ADMIN'].includes(role))) return true
  const access: Record<string, string[]> = {
    Dashboard: ['RECEPTIONIST', 'DOCTOR', 'NURSE', 'LAB_TECHNICIAN', 'PHARMACIST', 'BILLING_STAFF', 'ACCOUNTANT', 'INVENTORY_MANAGER', 'STAFF'],
    Patients: ['RECEPTIONIST', 'DOCTOR', 'NURSE', 'BILLING_STAFF'],
    'Add patient': ['RECEPTIONIST'], 'Patient profile': ['RECEPTIONIST', 'DOCTOR', 'NURSE', 'BILLING_STAFF'],
    Appointments: ['RECEPTIONIST', 'DOCTOR'], 'Rooms & beds': ['NURSE'], 'IP Management': ['DOCTOR', 'NURSE'],
    Nursing: ['NURSE'], Doctors: ['DOCTOR', 'RECEPTIONIST'], OPD: ['DOCTOR', 'RECEPTIONIST', 'NURSE'],
    Laboratory: ['DOCTOR', 'LAB_TECHNICIAN'], Pharmacy: ['DOCTOR', 'PHARMACIST'], Billing: ['BILLING_STAFF', 'ACCOUNTANT'],
    Inventory: ['INVENTORY_MANAGER', 'PHARMACIST'], Staff: [], Reports: ['ACCOUNTANT'], Settings: [],
  }
  return normalized.some(role => access[label]?.includes(role) ?? false)
}

