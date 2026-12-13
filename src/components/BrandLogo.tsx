export function BrandLogo() {
  return (
    <svg
      className="brand-logo"
      viewBox="0 0 104 38"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="tileFront" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="72%" stopColor="#fbf7ee" />
          <stop offset="100%" stopColor="#efe7d6" />
        </linearGradient>
      </defs>
      <g transform="rotate(-5 16 19)">
        <rect x="4" y="6.5" width="23.5" height="28.5" rx="4.5" fill="#18593f" />
        <rect x="4" y="5" width="23.5" height="27.5" rx="4.5" fill="#d6cbb4" />
        <rect
          x="4"
          y="3.5"
          width="23.5"
          height="26.5"
          rx="4.5"
          fill="url(#tileFront)"
          stroke="#c8bca3"
          strokeWidth="1"
        />
        <text
          x="15.8"
          y="23"
          textAnchor="middle"
          fill="#a63226"
          fontFamily="'Ma Shan Zheng', 'Kaiti SC', 'STKaiti', 'BiauKai', 'KaiTi', serif"
          fontSize="18.5"
          fontWeight="400"
        >
          胡
        </text>
      </g>
      <text
        x="33.5"
        y="27"
        fill="#193b2c"
        fontFamily="'Ma Shan Zheng', 'Kaiti SC', 'STKaiti', 'BiauKai', 'KaiTi', serif"
        fontSize="26"
        fontWeight="400"
        letterSpacing="0.5"
      >
        了吗
      </text>
      <g transform="rotate(8 92 20)">
        <text
          x="91.5"
          y="26.5"
          textAnchor="middle"
          fill="#a63226"
          fontFamily="'Ma Shan Zheng', 'Kaiti SC', 'STKaiti', 'Georgia', serif"
          fontSize="22"
          fontWeight="400"
        >
          ?
        </text>
      </g>
    </svg>
  )
}
