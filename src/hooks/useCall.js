import { useContext } from 'react'
import { CallContext } from '../context/callContext.js'

export const useCall = () => useContext(CallContext)
