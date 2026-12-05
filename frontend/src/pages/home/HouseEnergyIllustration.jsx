export default function HouseEnergyIllustration() {
  return (
    <svg
      className="house-illustration"
      viewBox="0 0 760 500"
      preserveAspectRatio="none"
      role="img"
      aria-label="Energy-smart home connected to appliance monitoring with live wattage, savings, and eco score"
    >
      <defs>
        <radialGradient id="sun-glow">
          <stop offset="0" stopColor="#FFD600" stopOpacity=".55" />
          <stop offset="1" stopColor="#FFD600" stopOpacity="0" />
        </radialGradient>
        <filter id="card-shadow" x="-30%" y="-30%" width="160%" height="180%">
          <feDropShadow dx="0" dy="7" stdDeviation="8" floodColor="#2B2118" floodOpacity=".16" />
        </filter>
        <filter id="window-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="9" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <rect x="1" y="1" width="758" height="498" rx="28" fill="#D8B98A" />
      <ellipse cx="640" cy="180" rx="42" ry="58" fill="url(#sun-glow)" />
      <ellipse cx="640" cy="180" rx="22" ry="31" fill="#FFD600" />
      <path d="M20 405 Q135 359 247 384 T474 380 T740 373 V500 H20Z" fill="#B58B56" opacity=".55" />
      <path d="M20 441 Q161 398 290 428 T540 420 T740 405 V500 H20Z" fill="#89613A" opacity=".35" />

      <g transform="translate(171 162) scale(.55 .8)">
        <path d="M174 208 380 73 586 208Z" fill="#49311F" />
        <path d="M224 205 H536 V365 Q536 380 521 380 H239 Q224 380 224 365Z" fill="#2B2118" />
        <path d="M360 132 338 178 H360 L349 202 394 155 H372 L389 132Z" fill="#FFD600" />

        <rect x="255" y="235" width="73" height="57" rx="11" fill="#FFD600" opacity=".28" filter="url(#window-glow)" />
        <rect x="255" y="235" width="73" height="57" rx="11" fill="#FFE56A" />
        <rect x="432" y="235" width="73" height="57" rx="11" fill="#FFD600" opacity=".28" filter="url(#window-glow)" />
        <rect x="432" y="235" width="73" height="57" rx="11" fill="#FFE56A" />
        <rect x="349" y="295" width="62" height="85" rx="12" fill="#FFD600" />
        <circle cx="398" cy="340" r="3" fill="#49311F" />
      </g>

      <path d="M185 430 C255 430 289 400 346 385" fill="none" stroke="#2B2118" strokeWidth="2" />
      <path d="M185 430 C255 447 289 420 346 404" fill="none" stroke="#FFD600" strokeWidth="3" strokeDasharray="8 8" />
      <path d="M465 430 H735" fill="none" stroke="#FFD600" strokeWidth="4" strokeDasharray="10 9" />

      <g aria-hidden="true">
        <path d="M184 297V465" stroke="#2B2118" strokeWidth="7" strokeLinecap="round" />
        <rect x="122" y="257" width="142" height="42" rx="21" fill="#FFF9ED" filter="url(#card-shadow)" />
        <circle cx="144" cy="278" r="11" fill="#FFD600" />
        <path d="m140 278 3 3 6-7" fill="none" stroke="#49311F" strokeWidth="2" strokeLinecap="round" />
        <text x="162" y="283" fill="#2B2118" fontSize="13" fontWeight="700" fontFamily="Inter, sans-serif">Smart insights</text>

        <rect x="500" y="365" width="57" height="81" rx="9" fill="#FFF9ED" stroke="#49311F" strokeWidth="3" />
        <circle cx="528" cy="395" r="19" fill="none" stroke="#B58B56" strokeWidth="4" />
        <path d="m530 381-10 15h7l-2 12 12-17h-7z" fill="#FFD600" />
        <path d="M515 430h27" stroke="#D8B98A" strokeWidth="5" strokeLinecap="round" />

        <rect x="591" y="386" width="69" height="58" rx="9" fill="#49311F" />
        <path d="M604 377q21-19 42 0m-34-8q13-12 26 0m-18-8q5-5 10 0" fill="none" stroke="#D8B98A" strokeWidth="3" strokeLinecap="round" />
        <rect x="603" y="404" width="22" height="24" rx="4" fill="#B58B56" />
        <path d="M633 407h18m-18 9h18m-18 9h18" stroke="#FFD600" strokeWidth="4" strokeLinecap="round" />

        <rect x="682" y="350" width="65" height="96" rx="9" fill="#FFF9ED" stroke="#49311F" strokeWidth="3" />
        <rect x="696" y="389" width="10" height="31" rx="2" fill="#B58B56" />
        <rect x="712" y="371" width="10" height="49" rx="2" fill="#FFD600" />
        <rect x="728" y="360" width="10" height="60" rx="2" fill="#89613A" />
        <path d="M695 363h27" stroke="#2B2118" strokeWidth="4" strokeLinecap="round" />
      </g>

      <g filter="url(#card-shadow)">
        <rect x="20" y="22" width="143" height="42" rx="21" fill="#FFF9ED" />
        <circle cx="42" cy="43" r="11" fill="#FFD600" />
        <path d="M42 35v11m0 4v1" stroke="#49311F" strokeWidth="2" strokeLinecap="round" />
        <text x="60" y="48" fill="#2B2118" fontSize="13" fontWeight="700" fontFamily="Inter, sans-serif">Lights 62 W</text>

        <rect x="514" y="18" width="145" height="42" rx="21" fill="#FFF9ED" />
        <circle cx="536" cy="39" r="11" fill="#FFD600" />
        <path d="M536 32v10m0 4v1" stroke="#49311F" strokeWidth="2" strokeLinecap="round" />
        <text x="554" y="44" fill="#2B2118" fontSize="13" fontWeight="700" fontFamily="Inter, sans-serif">Saved ₹320</text>

        <rect x="635" y="225" width="108" height="42" rx="21" fill="#FFF9ED" />
        <circle cx="656" cy="246" r="11" fill="#F3E8D3" />
        <path d="M651 246h10m-5-5v10" stroke="#B58B56" strokeWidth="2" strokeLinecap="round" />
        <text x="673" y="251" fill="#2B2118" fontSize="13" fontWeight="700" fontFamily="Inter, sans-serif">AC 1.2 kW</text>

        <rect x="18" y="320" width="139" height="42" rx="21" fill="#FFF9ED" />
        <circle cx="40" cy="341" r="11" fill="#D8B98A" />
        <path d="M40 347v-10m0 4-5-4m5 7 5-5" fill="none" stroke="#59402B" strokeWidth="2" strokeLinecap="round" />
        <text x="58" y="346" fill="#2B2118" fontSize="13" fontWeight="700" fontFamily="Inter, sans-serif">Eco Score 87</text>
      </g>
    </svg>
  );
}