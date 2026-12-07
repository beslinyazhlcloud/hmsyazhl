import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '../../AuthGate'
import { listDepartments, saveDepartment } from '../../services/departmentsSession'
import type { Department } from '../../services/departmentsSession'

export default function ConnectedDepartments() {
 const { user } = useAuth()
 const canRead=user.permissions.includes('departments.read'),canCreate=user.permissions.includes('departments.create'),canUpdate=user.permissions.includes('departments.update')
 const [query,setQuery]=useState(''),[submitted,setSubmitted]=useState(''),[offset,setOffset]=useState(0),[refresh,setRefresh]=useState(0)
 const [rows,setRows]=useState<Department[]>([]),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState('')
 const [editing,setEditing]=useState<Department|null>(null),[name,setName]=useState(''),[code,setCode]=useState(''),[description,setDescription]=useState(''),[active,setActive]=useState(true)
 useEffect(()=>{if(!canRead)return;let live=true;setLoading(true);setError('');listDepartments(submitted,offset).then(value=>{if(live)setRows(value)}).catch(err=>{if(live)setError(err instanceof Error?err.message:'Unable to load departments.')}).finally(()=>{if(live)setLoading(false)});return()=>{live=false}},[canRead,submitted,offset,refresh])
 function clear(){setEditing(null);setName('');setCode('');setDescription('');setActive(true)}
 function edit(row:Department){setEditing(row);setName(row.name);setCode(row.code||'');setDescription(row.description||'');setActive(row.active);setSuccess('');setError('')}
 async function submit(event:FormEvent){event.preventDefault();setBusy(true);setError('');setSuccess('');try{await saveDepartment({name:name.trim(),code:code.trim()||null,description:description.trim()||null,active,...(editing?{version:editing.version}:{})},editing?.id);clear();setSuccess('Department saved.');setRefresh(value=>value+1)}catch(err){setError(err instanceof Error?err.message:'Unable to save department.')}finally{setBusy(false)}}
 return <section className="workspace-record-page"><h1>Departments</h1><p>Development only: do not enter real patient information.</p>
 {error&&<p role="alert">{error}</p>}{success&&<p role="status">{success}</p>}
 {canRead?<><form onSubmit={event=>{event.preventDefault();setOffset(0);setSubmitted(query)}}><label>Search departments <input value={query} maxLength={150} onChange={event=>setQuery(event.target.value)}/></label> <button>Search</button></form>
 {loading?<p role="status">Loading departments…</p>:rows.length===0?<p>No departments found.</p>:<table><thead><tr><th>Department ID</th><th>Name</th><th>Code</th><th>Status</th><th>Action</th></tr></thead><tbody>{rows.map(row=><tr key={row.id}><td>{row.id}</td><td>{row.name}</td><td>{row.code||'—'}</td><td>{row.active?'Active':'Inactive'}</td><td>{canUpdate&&<button type="button" onClick={()=>edit(row)}>Edit</button>}</td></tr>)}</tbody></table>}
 <div><button type="button" disabled={loading||offset===0} onClick={()=>setOffset(Math.max(0,offset-25))}>Previous</button> <button type="button" disabled={loading||rows.length<25} onClick={()=>setOffset(offset+25)}>Next</button></div></>:<p>You need departments.read permission to view departments.</p>}
 {(editing?canUpdate:canCreate)&&<form onSubmit={event=>void submit(event)}><h2>{editing?'Edit department':'Add department'}</h2><label>Name <input required maxLength={150} value={name} onChange={event=>setName(event.target.value)}/></label> <label>Code <input maxLength={50} value={code} onChange={event=>setCode(event.target.value)}/></label> <label>Description <input maxLength={500} value={description} onChange={event=>setDescription(event.target.value)}/></label> <label><input type="checkbox" checked={active} onChange={event=>setActive(event.target.checked)}/> Active</label> <button disabled={busy}>{busy?'Saving…':'Save department'}</button>{editing&&<button type="button" onClick={clear}>Cancel edit</button>}</form>}
 </section>
}
