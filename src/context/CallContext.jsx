import { useCallback, useEffect, useRef, useState } from 'react'
import * as api from '../api/endpoints.js'
import { useChat } from '../hooks/useChat.js'
import { useToast } from '../hooks/useToast.js'

import { CallContext } from './callContext.js'

export default function CallProvider({ children }) {
  const chat = useChat()
  const toast = useToast()
  const socketRef = chat.socketRef
  const pc = useRef(null)
  const callIdRef = useRef(null)
  const pendingIce = useRef([])
  const remoteSet = useRef(false)
  const [call, setCall] = useState(null)
  const [phase, setPhase] = useState('idle')
  const [localStream, setLocalStream] = useState(null)
  const [remoteStream, setRemoteStream] = useState(null)
  const [peerMedia, setPeerMedia] = useState({ audio: true, video: true })
  const [muted, setMuted] = useState(false)
  const [cameraOff, setCameraOff] = useState(false)

  const cleanup = useCallback((message) => {
    pc.current?.close()
    pc.current = null
    localStream?.getTracks().forEach((track) => track.stop())
    setLocalStream(null)
    setRemoteStream(null)
    setCall(null)
    setPhase('idle')
    setMuted(false)
    setCameraOff(false)
    callIdRef.current = null
    pendingIce.current = []
    remoteSet.current = false
    if (message) toast.info(message)
  }, [localStream, toast])

  const getMedia = useCallback(async (type) => {
    if (!window.isSecureContext) throw new Error('Camera and microphone require HTTPS on your phone. Open the secure forwarded app link.')
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera and microphone are not supported')
    return navigator.mediaDevices.getUserMedia({ audio: true, video: type === 'video' })
  }, [])

  const makePeer = useCallback(async (stream, callId, iceServers) => {
    const data = iceServers ? { iceServers } : await api.getIceServers()
    setLocalStream(stream)
    const peer = new RTCPeerConnection({ iceServers: data.iceServers })
    stream.getTracks().forEach((track) => peer.addTrack(track, stream))
    peer.ontrack = (event) => setRemoteStream(event.streams[0])
    peer.onicecandidate = (event) => {
      if (event.candidate) socketRef.current?.emit('call:signal', { callId, data: { type: 'candidate', candidate: event.candidate.toJSON() } })
    }
    peer.onconnectionstatechange = () => peer.connectionState === 'connected' && setPhase('active')
    pc.current = peer
    callIdRef.current = callId
  }, [socketRef])

  const addIce = useCallback(async (candidate) => {
    if (remoteSet.current && pc.current) await pc.current.addIceCandidate(candidate).catch(() => {})
    else pendingIce.current.push(candidate)
  }, [])

  const flushIce = useCallback(async () => {
    remoteSet.current = true
    for (const candidate of pendingIce.current) await pc.current?.addIceCandidate(candidate).catch(() => {})
    pendingIce.current = []
  }, [])

  const start = useCallback(async (conversationId, type) => {
    if (phase !== 'idle') return
    let stream
    try {
      stream = await getMedia(type)
      const iceData = await api.getIceServers()
      const res = await new Promise((resolve) => socketRef.current?.emit('call:invite', { conversationId, type }, resolve))
      if (!res?.ok) throw Object.assign(new Error(res?.error?.message || 'Could not start call'), { status: res?.error?.status, code: res?.error?.code })
      setCall(res.call)
      callIdRef.current = res.call.id
      setPhase('calling')
      await makePeer(stream, res.call.id, iceData.iceServers)
    } catch (e) {
      stream?.getTracks().forEach((track) => track.stop())
      const message = e.name === 'NotAllowedError' ? 'Microphone or camera permission was denied'
        : e.name === 'NotFoundError' ? 'No microphone or camera was found'
        : e.code === 'OFFLINE' ? 'User is offline'
        : e.code === 'BUSY' ? 'User is busy'
        : e.message
      cleanup()
      toast.error(message)
    }
  }, [phase, getMedia, socketRef, makePeer, cleanup, toast])

  const accept = useCallback(async () => {
    if (!call) return
    let stream
    try {
      stream = await getMedia(call.type)
      await makePeer(stream, call.id)
      setPhase('connecting')
      const res = await new Promise((resolve) => socketRef.current?.emit('call:accept', { callId: call.id }, resolve))
      if (!res?.ok) cleanup()
    } catch (e) {
      stream?.getTracks().forEach((track) => track.stop())
      cleanup()
      toast.error(e.name === 'NotAllowedError' ? 'Microphone or camera permission was denied' : e.name === 'NotFoundError' ? 'No microphone or camera was found' : e.message)
    }
  }, [call, getMedia, makePeer, socketRef, cleanup, toast])

  const reject = useCallback(() => {
    if (callIdRef.current) socketRef.current?.emit('call:reject', { callId: callIdRef.current }, () => {})
    cleanup()
  }, [socketRef, cleanup])

  const hangUp = useCallback(() => {
    if (callIdRef.current) socketRef.current?.emit('call:end', { callId: callIdRef.current }, () => {})
    cleanup()
  }, [socketRef, cleanup])

  const toggleMute = useCallback(() => {
    const next = !muted
    localStream?.getAudioTracks().forEach((track) => { track.enabled = !next })
    setMuted(next)
    socketRef.current?.emit('call:media_state', { callId: callIdRef.current, audio: !next, video: !cameraOff })
  }, [muted, localStream, cameraOff, socketRef])

  const toggleCamera = useCallback(() => {
    const next = !cameraOff
    localStream?.getVideoTracks().forEach((track) => { track.enabled = !next })
    setCameraOff(next)
    socketRef.current?.emit('call:media_state', { callId: callIdRef.current, audio: !muted, video: !next })
  }, [cameraOff, localStream, muted, socketRef])

  useEffect(() => {
    const socket = socketRef.current
    if (!socket) return undefined
    const onIncoming = ({ call: incoming }) => {
      if (callIdRef.current) return
      setCall(incoming)
      setPhase('ringing')
    }
    const onAccepted = async ({ call: accepted }) => {
      if (accepted.id !== callIdRef.current || !pc.current) return
      setCall(accepted)
      setPhase('connecting')
      const offer = await pc.current.createOffer()
      await pc.current.setLocalDescription(offer)
      socket.emit('call:signal', { callId: accepted.id, data: { type: 'offer', sdp: offer.sdp } })
    }
    const onSignal = async ({ callId, data }) => {
      if (callId !== callIdRef.current || !pc.current) return
      if (data.type === 'offer') {
        await pc.current.setRemoteDescription({ type: 'offer', sdp: data.sdp })
        await flushIce()
        const answer = await pc.current.createAnswer()
        await pc.current.setLocalDescription(answer)
        socket.emit('call:signal', { callId, data: { type: 'answer', sdp: answer.sdp } })
      } else if (data.type === 'answer') {
        await pc.current.setRemoteDescription({ type: 'answer', sdp: data.sdp })
        await flushIce()
      } else if (data.type === 'candidate') {
        await addIce(data.candidate)
      }
    }
    const onEnded = ({ call: ended, reason }) => {
      if (ended.id !== (callIdRef.current ?? call?.id)) return
      const messages = { hangup: 'Call ended', rejected: 'Call declined', caller_cancelled: 'Call cancelled', no_answer: 'No answer', offline: 'User went offline', busy: 'User is busy', disconnected: 'Call disconnected', caller_disconnected: 'Caller disconnected', callee_disconnected: 'Callee disconnected', server_restart: 'Call ended' }
      cleanup(messages[reason] || 'Call ended')
    }
    const onHandled = ({ callId }) => {
      if (callId === callIdRef.current && phase === 'ringing') cleanup()
    }
    const onMedia = ({ callId, audio, video }) => {
      if (callId === callIdRef.current) setPeerMedia({ audio, video })
    }
    const onPeerReconnected = async ({ callId }) => {
      if (callId !== callIdRef.current || !pc.current) return
      pc.current.restartIce()
      const offer = await pc.current.createOffer({ iceRestart: true })
      await pc.current.setLocalDescription(offer)
      socket.emit('call:signal', { callId, data: { type: 'offer', sdp: offer.sdp } })
    }
    socket.on('call:incoming', onIncoming)
    socket.on('call:accepted', onAccepted)
    socket.on('call:signal', onSignal)
    socket.on('call:ended', onEnded)
    socket.on('call:handled', onHandled)
    socket.on('call:media_state', onMedia)
    socket.on('call:peer_reconnected', onPeerReconnected)
    return () => {
      socket.off('call:incoming', onIncoming)
      socket.off('call:accepted', onAccepted)
      socket.off('call:signal', onSignal)
      socket.off('call:ended', onEnded)
      socket.off('call:handled', onHandled)
      socket.off('call:media_state', onMedia)
      socket.off('call:peer_reconnected', onPeerReconnected)
    }
  }, [socketRef, chat.connected, chat.epoch, call, phase, cleanup, flushIce, addIce])

  useEffect(() => {
    if (!chat.connected || (phase !== 'connecting' && phase !== 'active') || !callIdRef.current) return
    socketRef.current?.emit('call:rejoin', { callId: callIdRef.current }, () => {})
  }, [chat.epoch, chat.connected, phase, socketRef])

  const value = { call, phase, localStream, remoteStream, peerMedia, muted, cameraOff, start, accept, reject, hangUp, toggleMute, toggleCamera }
  return <CallContext.Provider value={value}>{children}</CallContext.Provider>
}
