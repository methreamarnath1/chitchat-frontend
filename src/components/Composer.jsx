import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useChat } from '../hooks/useChat.js'
import { AttachIcon, CloseIcon, GifIcon, MicIcon, SendIcon } from './Icons.jsx'
import { getTrendingGifs, searchGifs } from '../api/endpoints.js'
import { useToast } from '../hooks/useToast.js'

const TYPING_INTERVAL = 2000
const ACCEPT = 'image/jpeg,image/png,image/gif,image/webp,application/pdf,text/plain,.doc,.docx,.xls,.xlsx,.ppt,.pptx,audio/webm,audio/ogg,audio/mpeg,audio/mp4,audio/x-m4a,audio/aac,audio/wav,video/mp4,video/webm,video/quicktime'

/** Emits typing=true at most every 2s, and false after 2s idle or on send. */
function useTypingSignal(conversationId) {
  const { emit } = useChat()
  const lastSent = useRef(0)
  const idle = useRef(null)

  const stop = useCallback(() => {
    clearTimeout(idle.current)
    if (lastSent.current) emit('typing', { conversationId, isTyping: false })
    lastSent.current = 0
  }, [conversationId, emit])

  const ping = useCallback(() => {
    const now = Date.now()
    if (now - lastSent.current >= TYPING_INTERVAL) {
      emit('typing', { conversationId, isTyping: true })
      lastSent.current = now
    }
    clearTimeout(idle.current)
    idle.current = setTimeout(stop, TYPING_INTERVAL)
  }, [conversationId, emit, stop])

  useEffect(() => stop, [stop])
  return { ping, stop }
}

export default function Composer({ conversationId }) {
  const { send, sendGif, drafts } = useChat()
  const toast = useToast()
  const [text, setText] = useState(() => drafts.current.get(conversationId) || '')
  const [file, setFile] = useState(null)
  const input = useRef(null)
  const picker = useRef(null)
  const typing = useTypingSignal(conversationId)
  const canSend = Boolean(text.trim() || file)
  const recorder = useRef(null)
  const micStream = useRef(null)
  const discardRecording = useRef(false)
  const recordingStarted = useRef(0)
  const [recording, setRecording] = useState(false)
  const [recordSeconds, setRecordSeconds] = useState(0)
  const [gifOpen, setGifOpen] = useState(false)
  const [gifQuery, setGifQuery] = useState('')
  const [gifs, setGifs] = useState([])
  const [gifOffset, setGifOffset] = useState(0)
  const [gifUnavailable, setGifUnavailable] = useState(false)

  useLayoutEffect(() => {
    const el = input.current
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`
  }, [text])

  useEffect(() => {
    // Not on phones, where it would open the keyboard straight away.
    if (window.matchMedia('(min-width: 900px)').matches) input.current.focus()
  }, [])

  const update = (value) => {
    drafts.current.set(conversationId, value)
    setText(value)
  }

  const change = (event) => {
    update(event.target.value)
    if (event.target.value.trim()) typing.ping()
    else typing.stop()
  }

  const submit = async (event) => {
    event?.preventDefault()
    if (!canSend) return
    const content = text.trim()
    const attachment = file
    update('')
    setFile(null)
    typing.stop()
    input.current.focus()
    const result = await send(conversationId, content, attachment)
    if (result.restoreDraft) {
      const newer = drafts.current.get(conversationId)
      update(newer ? `${content}\n${newer}` : content)
    }
  }

  const keyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) submit(event)
  }

  const pick = (event) => {
    const chosen = event.target.files[0]
    if (!chosen) return
    const limit = chosen.type.startsWith('image/') ? 5 * 1024 * 1024
      : chosen.type.startsWith('audio/') ? 10 * 1024 * 1024
      : chosen.type.startsWith('video/') ? 50 * 1024 * 1024
      : 20 * 1024 * 1024
    if (chosen.size > limit) {
      toast.error(chosen.type.startsWith('video/') ? 'Videos must be 50 MB or smaller'
        : chosen.type.startsWith('audio/') ? 'Voice messages must be 10 MB or smaller'
        : chosen.type.startsWith('image/') ? 'Images must be 5 MB or smaller'
        : 'Documents must be 20 MB or smaller')
      event.target.value = ''
      return
    }
    setFile(chosen)
    event.target.value = ''
    input.current.focus()
  }

  const stopMicTracks = () => {
    micStream.current?.getTracks().forEach((track) => track.stop())
    micStream.current = null
  }

  const cancelRecording = () => {
    discardRecording.current = true
    if (recorder.current?.state !== 'inactive') recorder.current?.stop()
    recorder.current = null
    stopMicTracks()
    setRecording(false)
    setRecordSeconds(0)
  }

  const startRecording = async () => {
    if (!window.isSecureContext) {
      toast.error('Voice recording requires HTTPS on your phone. Open the secure forwarded app link.')
      return
    }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      toast.error('Voice recording is not supported in this browser')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      micStream.current = stream
      discardRecording.current = false
      const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus']
        .find((type) => MediaRecorder.isTypeSupported(type))
      const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      const chunks = []
      recordingStarted.current = Date.now()
      rec.ondataavailable = (event) => event.data.size && chunks.push(event.data)
      rec.onstop = () => {
        const elapsed = Math.round((Date.now() - recordingStarted.current) / 1000)
        const type = rec.mimeType || 'audio/webm'
        const extension = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm'
        stopMicTracks()
        setRecording(false)
        if (discardRecording.current) {
          discardRecording.current = false
        } else if (elapsed < 1) {
          toast.error('Recording is too short')
        } else {
          send(conversationId, '', new File(chunks, `voice.${extension}`, { type }), elapsed)
        }
      }
      recorder.current = rec
      rec.start()
      setRecording(true)
      setRecordSeconds(0)
    } catch (e) {
      stopMicTracks()
      toast.error(e.name === 'NotAllowedError' ? 'Microphone permission was denied' : e.name === 'NotFoundError' ? 'No microphone was found' : e.message)
    }
  }

  useEffect(() => {
    if (!recording) return undefined
    const timer = setInterval(() => setRecordSeconds((value) => value + 1), 1000)
    return () => clearInterval(timer)
  }, [recording])

  useEffect(() => {
    if (!gifOpen) return
    let cancelled = false
    const timer = setTimeout(async () => {
      try {
        const data = gifQuery.trim()
          ? await searchGifs(gifQuery.trim(), { limit: 24, offset: gifOffset })
          : await getTrendingGifs({ limit: 24, offset: gifOffset })
        if (!cancelled) setGifs((current) => gifOffset ? [...current, ...data.gifs] : data.gifs)
      } catch (e) {
        if (e.status === 503) setGifUnavailable(true)
        else toast.error(e.message)
      }
    }, gifQuery.trim() ? 300 : 0)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [gifOpen, gifQuery, gifOffset, toast])

  return (
    <form className="composer" onSubmit={submit}>
      {gifOpen && (
        <div className="gif-picker">
          <div className="gif-picker-head">
            <input value={gifQuery} onChange={(e) => { setGifQuery(e.target.value); setGifOffset(0) }} placeholder="Search GIFs" aria-label="Search GIFs" />
            <button type="button" className="icon-btn" onClick={() => setGifOpen(false)} aria-label="Close GIF picker"><CloseIcon /></button>
          </div>
          {gifUnavailable ? <p className="muted">GIF search is not available</p> : (
            <>
              <div className="gif-grid" onScroll={(event) => {
                const el = event.currentTarget
                if (el.scrollTop + el.clientHeight >= el.scrollHeight - 40) setGifOffset((value) => value + 24)
              }}>
                {gifs.map((gif) => (
                  <button type="button" key={gif.id} onClick={() => { sendGif(conversationId, gif); setGifOpen(false) }} aria-label={`Send GIF ${gif.title}`}>
                    <img src={gif.previewUrl} alt={gif.title} loading="lazy" />
                  </button>
                ))}
              </div>
              <small>Powered by GIPHY</small>
            </>
          )}
        </div>
      )}
      {file && (
        <div className="attachment-chip">
          <span>{file.name}</span>
          <button type="button" className="icon-btn" onClick={() => setFile(null)} aria-label="Remove attachment"><CloseIcon /></button>
        </div>
      )}
      {recording && (
        <div className="recording-bar">
          <span aria-live="polite">● Recording {recordSeconds}s</span>
          <button type="button" className="link" onClick={cancelRecording}>Cancel</button>
          <button type="button" className="btn btn-small" onClick={() => recorder.current?.stop()} disabled={recordSeconds < 1}>Send</button>
        </div>
      )}
      <div className="composer-row">
        <button type="button" className="icon-btn accent" onClick={() => picker.current.click()} aria-label="Attach a file" title="Attach a file">
          <AttachIcon />
        </button>
        <input ref={picker} type="file" accept={ACCEPT} onChange={pick} hidden data-testid="attach-input" />
        <textarea
          ref={input}
          rows={1}
          value={text}
          onChange={change}
          onKeyDown={keyDown}
          onBlur={typing.stop}
          maxLength={4000}
          placeholder="Type a message"
          aria-label="Type a message"
        />
        <button type="button" className="icon-btn" onClick={() => { setGifUnavailable(false); setGifOpen((value) => !value) }} aria-label="Choose a GIF"><GifIcon /></button>
        {!text.trim() && !file && (
          <button type="button" className="icon-btn" onClick={recording ? cancelRecording : startRecording} aria-label={recording ? 'Cancel voice message' : 'Record voice message'}><MicIcon /></button>
        )}
        {canSend && <button type="submit" className="send" aria-label="Send message"><SendIcon /></button>}
      </div>
    </form>
  )
}
