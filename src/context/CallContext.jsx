import { useCallback, useEffect, useRef, useState } from 'react'
import * as api from '../api/endpoints.js'
import { useChat } from '../hooks/useChat.js'
import { useToast } from '../hooks/useToast.js'
import { useAuth } from '../hooks/useAuth.js'

import { CallContext } from './callContext.js'

const ACK_TIMEOUT = 10000

function emitAck(socket, event, payload) {
  return new Promise((resolve, reject) => {
    if (!socket?.connected) {
      reject(new Error('Reconnecting…'))
      return
    }
    socket.timeout(ACK_TIMEOUT).emit(event, payload, (timeout, response) => {
      if (timeout) reject(new Error('No response from the server'))
      else if (!response?.ok) {
        const error = response?.error || {}
        reject(Object.assign(new Error(error.message || 'Could not join call'), { status: error.status, code: error.code }))
      } else resolve(response)
    })
  })
}

export default function CallProvider({ children }) {
  const chat = useChat()
  const toast = useToast()
  const { user } = useAuth()
  const socketRef = chat.socketRef
  const pc = useRef(null)
  const callIdRef = useRef(null)
  const callEpochRef = useRef(null)
  const localStreamRef = useRef(null)
  const pendingIce = useRef([])
  const remoteSet = useRef(false)
  const groupPeers = useRef(new Map())
  const groupCandidates = useRef(new Map())
  const groupOfferers = useRef(new Set())
  const groupIceServers = useRef([])
  const isCaller = useRef(false)
  const [call, setCall] = useState(null)
  const [phase, setPhase] = useState('idle')
  const [localStream, setLocalStream] = useState(null)
  const [remoteStream, setRemoteStream] = useState(null)
  const [groupStreams, setGroupStreams] = useState({})
  const [groupMedia, setGroupMedia] = useState({})
  const [groupSpeakerId, setGroupSpeakerId] = useState(null)
  const [peerMedia, setPeerMedia] = useState({ audio: true, video: true })
  const [muted, setMuted] = useState(false)
  const [cameraOff, setCameraOff] = useState(false)

  const cleanup = useCallback((message) => {
    pc.current?.close()
    pc.current = null
    groupPeers.current.forEach((peer) => peer.close())
    groupPeers.current.clear()
    groupCandidates.current.clear()
    groupOfferers.current.clear()
    groupIceServers.current = []
    localStreamRef.current?.getTracks().forEach((track) => track.stop())
    localStreamRef.current = null
    setLocalStream(null)
    setRemoteStream(null)
    setGroupStreams({})
    setGroupMedia({})
    setGroupSpeakerId(null)
    setCall(null)
    setPhase('idle')
    setPeerMedia({ audio: true, video: true })
    setMuted(false)
    setCameraOff(false)
    callIdRef.current = null
    callEpochRef.current = null
    pendingIce.current = []
    remoteSet.current = false
    isCaller.current = false
    if (message) toast.info(message)
  }, [toast])

  const setLocalMedia = useCallback((stream) => {
    localStreamRef.current = stream
    setLocalStream(stream)
  }, [])

  const getIceConfig = useCallback(async () => {
    const data = await api.getIceServers()
    if (data.hasTurn === false) toast.info('No TURN server is configured. Calls may fail on mobile data.')
    return data
  }, [toast])

  const getMedia = useCallback(async (type) => {
    if (!window.isSecureContext) throw new Error('Camera and microphone require HTTPS on your phone. Open the secure forwarded app link.')
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera and microphone are not supported')
    return navigator.mediaDevices.getUserMedia({
      audio: true,
      video: type === 'video'
        ? { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }
        : false,
    })
  }, [])

  const emitGroup = useCallback((event, payload) => {
    const socket = socketRef.current
    if (!socket?.connected) {
      toast.error('Reconnecting…')
      return
    }
    socket.timeout(ACK_TIMEOUT).emit(event, payload, (timeout, response) => {
      if (timeout) toast.error('No response from the server')
      else if (!response?.ok) toast.error(response?.error?.message || 'Could not complete group call action')
    })
  }, [socketRef, toast])

  const makePeer = useCallback(async (stream, callId, iceServers) => {
    const data = iceServers ? { iceServers } : await getIceConfig()
    setLocalMedia(stream)
    const peer = new RTCPeerConnection({ iceServers: data.iceServers })
    stream.getTracks().forEach((track) => peer.addTrack(track, stream))
    peer.ontrack = (event) => setRemoteStream(event.streams[0])
    peer.onicecandidate = (event) => {
      if (event.candidate) socketRef.current?.emit('call:signal', { callId, data: { type: 'candidate', candidate: event.candidate.toJSON() } })
    }
    peer.onconnectionstatechange = () => {
      if (peer.connectionState === 'connected') setPhase('active')
      if (peer.connectionState === 'failed') {
        socketRef.current?.emit('call:end', { callId }, () => {})
        cleanup('Connection failed. The call has ended.')
      }
    }
    pc.current = peer
    callIdRef.current = callId
  }, [socketRef, cleanup, getIceConfig, setLocalMedia])

  const addIce = useCallback(async (candidate) => {
    if (remoteSet.current && pc.current) {
      try { await pc.current.addIceCandidate(candidate) } catch (error) { toast.error(error.message) }
    } else pendingIce.current.push(candidate)
  }, [toast])

  const flushIce = useCallback(async () => {
    remoteSet.current = true
    for (const candidate of pendingIce.current) {
      try { await pc.current?.addIceCandidate(candidate) } catch (error) { toast.error(error.message) }
    }
    pendingIce.current = []
  }, [toast])

  const createGroupPeer = useCallback((userId, stream, callId) => {
    const peer = new RTCPeerConnection({ iceServers: groupIceServers.current })
    stream.getTracks().forEach((track) => peer.addTrack(track, stream))
    peer.ontrack = (event) => {
      if (event.streams[0]) setGroupStreams((current) => ({ ...current, [userId]: event.streams[0] }))
    }
    peer.onicecandidate = (event) => {
      if (event.candidate) {
        emitGroup('gcall:signal', {
          callId,
          to: userId,
          data: { type: 'candidate', candidate: event.candidate.toJSON() },
        })
      }
    }
    peer.onconnectionstatechange = () => {
      if (peer.connectionState === 'failed') {
        emitGroup('gcall:leave', { callId })
        cleanup('Connection failed. The call has ended.')
      }
    }
    groupPeers.current.set(userId, peer)
    return peer
  }, [cleanup, emitGroup])

  const offerGroupPeer = useCallback(async (userId, stream, callId) => {
    const peer = createGroupPeer(userId, stream, callId)
    groupOfferers.current.add(userId)
    const offer = await peer.createOffer()
    await peer.setLocalDescription(offer)
    emitGroup('gcall:signal', { callId, to: userId, data: { type: 'offer', sdp: offer.sdp } })
  }, [createGroupPeer, emitGroup])

  const start = useCallback(async (conversationId, type) => {
    if (phase !== 'idle') return
    let stream
    try {
      stream = await getMedia(type)
      const iceData = await getIceConfig()
      const res = await emitAck(socketRef.current, 'call:invite', { conversationId, type })
      setCall(res.call)
      isCaller.current = true
      callIdRef.current = res.call.id
      callEpochRef.current = chat.epoch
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
  }, [phase, getMedia, getIceConfig, socketRef, makePeer, cleanup, toast, chat.epoch])

  const startGroup = useCallback(async (conversationId, type) => {
    if (phase !== 'idle') return
    let stream
    try {
      stream = await getMedia(type)
      const iceData = await getIceConfig()
      const res = await emitAck(socketRef.current, 'gcall:start', { conversationId, type })
      const groupCall = {
        ...res.call,
        isGroup: true,
        conversationId,
        participantIds: [...new Set([...(res.call.participantIds || []), user.id])],
      }
      callIdRef.current = groupCall.id
      callEpochRef.current = chat.epoch
      setCall(groupCall)
      groupIceServers.current = iceData.iceServers
      setLocalMedia(stream)
      setGroupMedia({ [user.id]: { audio: true, video: type === 'video' } })
      setPhase('active')
    } catch (e) {
      stream?.getTracks().forEach((track) => track.stop())
      cleanup()
      if (e.code === 'CALL_IN_PROGRESS') {
        try {
          const data = await api.getConversationCall(conversationId)
          if (data.call) {
            const groupCall = { ...data.call, isGroup: true, conversationId }
            setCall(groupCall)
            callIdRef.current = groupCall.id
            callEpochRef.current = chat.epoch
            setPhase('ringing')
            return
          }
          toast.info('A group call is already in progress. Join it from the chat.')
        } catch (error) {
          toast.error(error.message)
        }
      } else toast.error(e.name === 'NotAllowedError' ? 'Microphone or camera permission was denied'
        : e.name === 'NotFoundError' ? 'No microphone or camera was found'
        : e.message)
    }
  }, [phase, getMedia, getIceConfig, socketRef, cleanup, toast, setLocalMedia, chat.epoch, user.id])

  const joinGroup = useCallback(async (callId, type, conversationId) => {
    if (phase !== 'idle' && !(phase === 'ringing' && call?.isGroup && call.id === callId)) return
    const groupCall = call?.id === callId ? call : { id: callId, type, conversationId }
    let stream
    try {
      stream = await getMedia(groupCall?.type || 'audio')
      const iceData = await getIceConfig()
      const res = await emitAck(socketRef.current, 'gcall:join', { callId })
      const participants = [...new Set([...(res.participants || []), user.id])]
      const currentCall = {
        ...res.call,
        isGroup: true,
        conversationId: res.call.conversationId || groupCall?.conversationId,
        participantIds: [...new Set([...(res.call.participantIds || []), ...participants])],
      }
      setCall(currentCall)
      callIdRef.current = callId
      callEpochRef.current = chat.epoch
      groupIceServers.current = iceData.iceServers
      setLocalMedia(stream)
      setGroupMedia((current) => ({ ...current, [user.id]: { audio: true, video: groupCall.type === 'video' } }))
      setPhase('connecting')
      const existingParticipants = participants.filter((id) => id !== user.id)
      for (const userId of existingParticipants) await offerGroupPeer(userId, stream, callId)
      if (existingParticipants.length === 0) setPhase('active')
      emitGroup('gcall:media_state', { callId, audio: true, video: groupCall.type === 'video' })
    } catch (e) {
      stream?.getTracks().forEach((track) => track.stop())
      cleanup()
      toast.error(e.name === 'NotAllowedError' ? 'Microphone or camera permission was denied'
        : e.name === 'NotFoundError' ? 'No microphone or camera was found'
        : e.message)
    }
  }, [phase, call, getMedia, getIceConfig, socketRef, user.id, offerGroupPeer, cleanup, toast, setLocalMedia, chat.epoch, emitGroup])

  const accept = useCallback(async () => {
    if (!call) return
    if (call.isGroup) {
      await joinGroup(call.id, call.type, call.conversationId)
      return
    }
    let stream
    try {
      stream = await getMedia(call.type)
      await makePeer(stream, call.id)
      setPhase('connecting')
      const res = await emitAck(socketRef.current, 'call:accept', { callId: call.id })
      if (res.call) setCall(res.call)
    } catch (e) {
      stream?.getTracks().forEach((track) => track.stop())
      cleanup()
      toast.error(e.name === 'NotAllowedError' ? 'Microphone or camera permission was denied'
        : e.name === 'NotFoundError' ? 'No microphone or camera was found'
        : e.message)
    }
  }, [call, getMedia, makePeer, socketRef, joinGroup, cleanup, toast])

  const reject = useCallback(() => {
    if (!callIdRef.current) return
    if (call?.isGroup) emitGroup('gcall:decline', { callId: callIdRef.current })
    else socketRef.current?.emit('call:reject', { callId: callIdRef.current }, () => {})
    cleanup()
  }, [call, socketRef, emitGroup, cleanup])

  const hangUp = useCallback(() => {
    if (callIdRef.current) {
      if (call?.isGroup) emitGroup('gcall:leave', { callId: callIdRef.current })
      else socketRef.current?.emit('call:end', { callId: callIdRef.current }, () => {})
    }
    cleanup()
  }, [call, socketRef, emitGroup, cleanup])

  const toggleMute = useCallback(() => {
    const next = !muted
    localStream?.getAudioTracks().forEach((track) => { track.enabled = !next })
    setMuted(next)
    const payload = { callId: callIdRef.current, audio: !next, video: !cameraOff }
    if (call?.isGroup) emitGroup('gcall:media_state', payload)
    else socketRef.current?.emit('call:media_state', payload)
  }, [muted, localStream, cameraOff, socketRef, call, emitGroup])

  const toggleCamera = useCallback(() => {
    const next = !cameraOff
    localStream?.getVideoTracks().forEach((track) => { track.enabled = !next })
    setCameraOff(next)
    const payload = { callId: callIdRef.current, audio: !muted, video: !next }
    if (call?.isGroup) emitGroup('gcall:media_state', payload)
    else socketRef.current?.emit('call:media_state', payload)
  }, [cameraOff, localStream, muted, socketRef, call, emitGroup])

  useEffect(() => {
    const socket = socketRef.current
    if (!socket) return undefined
    const onIncoming = ({ call: incoming }) => {
      if (callIdRef.current) return
      setCall(incoming)
      callIdRef.current = incoming.id
      callEpochRef.current = chat.epoch
      isCaller.current = false
      setPhase('ringing')
    }
    const onAccepted = async ({ call: accepted }) => {
      if (accepted.id !== callIdRef.current || !pc.current) return
      setCall(accepted)
      setPhase('connecting')
      try {
        const offer = await pc.current.createOffer()
        await pc.current.setLocalDescription(offer)
        socket.emit('call:signal', { callId: accepted.id, data: { type: 'offer', sdp: offer.sdp } })
      } catch (error) {
        toast.error(error.message)
      }
    }
    const onSignal = async ({ callId, data }) => {
      if (callId !== callIdRef.current || !pc.current) return
      try {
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
      } catch (error) {
        toast.error(error.message)
      }
    }
    const onEnded = ({ call: ended, reason }) => {
      if (ended?.id !== (callIdRef.current ?? call?.id)) return
      const messages = { hangup: 'Call ended', rejected: 'Call declined', caller_cancelled: 'Call cancelled', no_answer: 'No answer', offline: 'User went offline', busy: 'User is busy', disconnected: 'Call disconnected', caller_disconnected: 'Caller disconnected', callee_disconnected: 'Callee disconnected', server_restart: 'Call ended' }
      cleanup(messages[reason] || 'Call ended')
    }
    const onHandled = ({ callId }) => {
      if (callId === callIdRef.current && phase === 'ringing') cleanup()
    }
    const onMedia = ({ callId, userId, audio, video }) => {
      if (callId !== callIdRef.current) return
      if (call?.isGroup) setGroupMedia((current) => ({ ...current, [userId]: { audio, video } }))
      else setPeerMedia({ audio, video })
    }
    const onPeerReconnected = async ({ callId }) => {
      if (callId !== callIdRef.current || !pc.current || !isCaller.current) return
      try {
        pc.current.restartIce()
        const offer = await pc.current.createOffer({ iceRestart: true })
        await pc.current.setLocalDescription(offer)
        socket.emit('call:signal', { callId, data: { type: 'offer', sdp: offer.sdp } })
      } catch (error) {
        toast.error(error.message)
      }
    }
    const onGroupIncoming = ({ call: incoming }) => {
      if (callIdRef.current) return
      setCall({ ...incoming, isGroup: true, participantIds: incoming.participantIds || [] })
      callIdRef.current = incoming.id
      callEpochRef.current = chat.epoch
      setPhase('ringing')
    }
    const onGroupJoined = ({ callId, userId }) => {
      if (callId !== callIdRef.current) return
      setCall((current) => current && ({ ...current, participantIds: [...new Set([...(current.participantIds || []), userId])] }))
    }
    const onGroupLeft = ({ callId, userId }) => {
      if (callId !== callIdRef.current) return
      groupPeers.current.get(userId)?.close()
      groupPeers.current.delete(userId)
      groupCandidates.current.delete(userId)
      groupOfferers.current.delete(userId)
      setGroupStreams((current) => {
        const next = { ...current }
        delete next[userId]
        return next
      })
      setGroupMedia((current) => {
        const next = { ...current }
        delete next[userId]
        return next
      })
      setCall((current) => current && ({
        ...current,
        participantIds: (current.participantIds || []).filter((id) => id !== userId),
      }))
    }
    const onGroupSignal = async ({ callId, from, data }) => {
      if (callId !== callIdRef.current || !call?.isGroup || !localStream) return
      try {
        let peer = groupPeers.current.get(from)
        if (data.type === 'offer') {
          if (!peer) peer = createGroupPeer(from, localStream, callId)
          await peer.setRemoteDescription({ type: 'offer', sdp: data.sdp })
          for (const candidate of groupCandidates.current.get(from) || []) await peer.addIceCandidate(candidate)
          groupCandidates.current.delete(from)
          const answer = await peer.createAnswer()
          await peer.setLocalDescription(answer)
          emitGroup('gcall:signal', { callId, to: from, data: { type: 'answer', sdp: answer.sdp } })
          setPhase('active')
        } else if (data.type === 'answer' && peer) {
          await peer.setRemoteDescription({ type: 'answer', sdp: data.sdp })
          for (const candidate of groupCandidates.current.get(from) || []) await peer.addIceCandidate(candidate)
          groupCandidates.current.delete(from)
          setPhase('active')
        } else if (data.type === 'candidate') {
          const candidate = new RTCIceCandidate(data.candidate)
          if (peer?.remoteDescription) await peer.addIceCandidate(candidate)
          else groupCandidates.current.set(from, [...(groupCandidates.current.get(from) || []), candidate])
        }
      } catch (error) {
        toast.error(error.message)
      }
    }
    const onGroupMedia = ({ callId, userId, audio, video }) => {
      if (callId === callIdRef.current) setGroupMedia((current) => ({ ...current, [userId]: { audio, video } }))
    }
    const onGroupReconnected = async ({ callId, userId, from }) => {
      if (callId !== callIdRef.current || !call?.isGroup) return
      const peerId = userId || from
      const peer = groupPeers.current.get(peerId)
      if (!peer || !groupOfferers.current.has(peerId)) return
      try {
        peer.restartIce()
        const offer = await peer.createOffer({ iceRestart: true })
        await peer.setLocalDescription(offer)
        emitGroup('gcall:signal', { callId, to: peerId, data: { type: 'offer', sdp: offer.sdp } })
      } catch (error) {
        toast.error(error.message)
      }
    }
    const onGroupEnded = ({ call: ended }) => {
      if (ended?.id !== callIdRef.current) return
      cleanup('Group call ended')
    }
    socket.on('call:incoming', onIncoming)
    socket.on('call:accepted', onAccepted)
    socket.on('call:signal', onSignal)
    socket.on('call:ended', onEnded)
    socket.on('call:handled', onHandled)
    socket.on('call:media_state', onMedia)
    socket.on('call:peer_reconnected', onPeerReconnected)
    socket.on('gcall:incoming', onGroupIncoming)
    socket.on('gcall:participant_joined', onGroupJoined)
    socket.on('gcall:participant_left', onGroupLeft)
    socket.on('gcall:signal', onGroupSignal)
    socket.on('gcall:media_state', onGroupMedia)
    socket.on('gcall:peer_reconnected', onGroupReconnected)
    socket.on('gcall:handled', onHandled)
    socket.on('gcall:ended', onGroupEnded)
    return () => {
      socket.off('call:incoming', onIncoming)
      socket.off('call:accepted', onAccepted)
      socket.off('call:signal', onSignal)
      socket.off('call:ended', onEnded)
      socket.off('call:handled', onHandled)
      socket.off('call:media_state', onMedia)
      socket.off('call:peer_reconnected', onPeerReconnected)
      socket.off('gcall:incoming', onGroupIncoming)
      socket.off('gcall:participant_joined', onGroupJoined)
      socket.off('gcall:participant_left', onGroupLeft)
      socket.off('gcall:signal', onGroupSignal)
      socket.off('gcall:media_state', onGroupMedia)
      socket.off('gcall:peer_reconnected', onGroupReconnected)
      socket.off('gcall:handled', onHandled)
      socket.off('gcall:ended', onGroupEnded)
    }
  }, [socketRef, chat.connected, chat.epoch, call, phase, localStream, cleanup, flushIce, addIce, createGroupPeer, emitGroup, toast])

  useEffect(() => {
    if (!call?.isGroup || !['connecting', 'active'].includes(phase)) {
      return undefined
    }

    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) {
      toast.error('Live speaker detection is not supported in this browser')
      return undefined
    }

    let audioContext
    let frame
    let active = true
    try {
      audioContext = new AudioContextClass()
      const sources = Object.entries({ ...groupStreams, [user.id]: localStream })
        .filter(([, stream]) => stream?.getAudioTracks().length)
        .map(([id, stream]) => {
          const analyser = audioContext.createAnalyser()
          analyser.fftSize = 512
          audioContext.createMediaStreamSource(stream).connect(analyser)
          return { id, analyser, samples: new Uint8Array(analyser.fftSize) }
        })
      const detect = () => {
        if (!active) return
        let speakerId = null
        let peak = 0.035
        for (const source of sources) {
          source.analyser.getByteTimeDomainData(source.samples)
          let sum = 0
          for (const value of source.samples) {
            const sample = (value - 128) / 128
            sum += sample * sample
          }
          const level = Math.sqrt(sum / source.samples.length)
          if (level > peak) {
            peak = level
            speakerId = source.id
          }
        }
        setGroupSpeakerId((current) => current === speakerId ? current : speakerId)
        frame = requestAnimationFrame(detect)
      }
      audioContext.resume().then(detect).catch((error) => {
        if (active) toast.error(error.message)
      })
    } catch (error) {
      toast.error(error.message)
    }

    return () => {
      active = false
      cancelAnimationFrame(frame)
      if (audioContext && audioContext.state !== 'closed') audioContext.close()
    }
  }, [call?.isGroup, phase, groupStreams, localStream, user.id, toast])

  useEffect(() => {
    if (!chat.connected || phase === 'idle' || !callIdRef.current || callEpochRef.current === chat.epoch) return
    if (call?.isGroup) {
      emitGroup('gcall:rejoin', { callId: callIdRef.current })
    } else {
      socketRef.current?.emit('call:rejoin', { callId: callIdRef.current }, () => {})
    }
    callEpochRef.current = chat.epoch
  }, [chat.epoch, chat.connected, phase, socketRef, call, emitGroup])

  const value = {
    call, phase, localStream, remoteStream, groupStreams, groupMedia, groupSpeakerId, peerMedia, muted, cameraOff,
    start, startGroup, joinGroup, accept, reject, hangUp, toggleMute, toggleCamera,
  }
  return <CallContext.Provider value={value}>{children}</CallContext.Provider>
}
