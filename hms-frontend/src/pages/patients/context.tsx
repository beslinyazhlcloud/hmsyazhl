import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
const patientClient=new QueryClient({defaultOptions:{queries:{retry:1,refetchOnWindowFocus:true}}})
export function PatientProvider({children}:{children:ReactNode}){return <QueryClientProvider client={patientClient}>{children}</QueryClientProvider>}
