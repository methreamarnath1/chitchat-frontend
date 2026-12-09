function Icon({ children, size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}

export const BackIcon = () => <Icon><path d="M19 12H5M11 6l-6 6 6 6" /></Icon>
export const ComposeIcon = () => <Icon><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></Icon>
export const BellIcon = () => <Icon><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.700 21a2 2 0 0 1-3.400 0" /></Icon>
export const SearchIcon = () => <Icon size={16}><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></Icon>
export const VideoIcon = () => <Icon><rect x="2" y="6" width="14" height="12" rx="3" fill="currentColor" /><path d="m16 10 6-3v10l-6-3z" fill="currentColor" /></Icon>
export const PhoneIcon = () => <Icon><path fill="currentColor" d="M5 3h4l2 5-2.500 1.500a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z" /></Icon>
export const AttachIcon = () => <Icon><path d="m21 11-8.500 8.500a5 5 0 0 1-7-7L14 4a3.300 3.300 0 0 1 4.700 4.700l-8.500 8.500a1.700 1.700 0 0 1-2.400-2.400L15.500 7" /></Icon>
export const SendIcon = () => <Icon size={18}><path d="M12 19V5M6 11l6-6 6 6" /></Icon>
export const MicIcon = () => <Icon><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></Icon>
export const GifIcon = () => (
  <svg width="26" height="22" viewBox="0 0 26 22" aria-hidden="true">
    <text x="13" y="15" textAnchor="middle" fontSize="11" fontWeight="800" fill="currentColor">GIF</text>
  </svg>
)
export const FileIcon = () => <Icon><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6" /></Icon>
export const CloseIcon = () => <Icon size={18}><path d="M18 6 6 18M6 6l12 12" /></Icon>
export const GroupIcon = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="9" cy="8" r="4" /><path d="M1 20c0-4 3.600-6 8-6s8 2 8 6z" /><circle cx="17" cy="9" r="3" /><path d="M18 14c3 .3 5 2 5 5h-4c0-2-.3-3.600-1-5z" />
  </svg>
)
export const ChatTabIcon = () => <Icon size={24}><path fill="currentColor" d="M12 3c-5 0-9 3.500-9 8 0 2.200 1 4.200 2.700 5.600L5 21l4.200-2c.9.2 1.800.3 2.800.3 5 0 9-3.500 9-8.300S17 3 12 3z" /></Icon>
export const SettingsTabIcon = () => <Icon size={24}><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.900 4.900 7 7M17 17l2.100 2.100M2 12h3M19 12h3M4.900 19.100 7 17M17 7l2.100-2.100" /></Icon>

/** One tick for sent, two for delivered and read. Colour comes from CSS. */
export const TickIcon = ({ double }) => (
  <svg width="18" height="12" viewBox="0 0 18 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m1 6.500 3.500 3.500L12 2" />
    {double && <path d="m8.500 9.500.5.5L17 2" />}
  </svg>
)
