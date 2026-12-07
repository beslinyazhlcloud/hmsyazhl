import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { createServer } from 'vite'

const server = await createServer({server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
after(()=>server.close())
const {default:NursingStation} = await server.ssrLoadModule('/src/pages/nursing/NursingStation.tsx')

test('nursing dashboard renders safely when no patients exist',()=>{
  const html=renderToStaticMarkup(React.createElement(MemoryRouter,{initialEntries:['/nursing-station']},React.createElement(NursingStation)))
  assert.match(html,/No priority patient alerts/)
})
