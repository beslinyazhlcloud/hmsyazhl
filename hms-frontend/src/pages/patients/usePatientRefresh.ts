import { useQueryClient } from '@tanstack/react-query'
export function usePatientRefresh(){const client=useQueryClient();return()=>{void client.invalidateQueries({queryKey:['patients']})}}
