import { useState } from 'react'
import { imageUrl } from '../utils/media.js'
import { initials } from '../utils/initials.js'
import { GroupIcon } from './Icons.jsx'

export default function Avatar({ name, image, group = false, online = false, size = 52 }) {
  const [failed, setFailed] = useState('')
  const src = imageUrl(image)
  const showImage = src && failed !== src

  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.34 }}>
      {showImage && <img src={src} alt="" onError={() => setFailed(src)} />}
      {!showImage && group && <GroupIcon size={size * 0.55} />}
      {!showImage && !group && <span aria-hidden="true">{initials(name)}</span>}
      {online && <span className="online-dot" role="img" aria-label="Online" />}
    </span>
  )
}
