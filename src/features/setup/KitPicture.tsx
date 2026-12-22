import { pads, type Instrument } from "../../drums/pads";

export function KitPicture({ active }: { active: Instrument | Instrument[] }) {
  const targets = Array.isArray(active) ? active : [active];
  return (
    <svg
      viewBox="0 0 600 400"
      role="img"
      aria-label={
        targets.map((id) => pads.find((p) => p.id === id)?.name).join(" and ") +
        " highlighted on the kit"
      }
      className="w-full max-w-lg mx-auto"
    >
      <ellipse cx="304" cy="346" rx="264" ry="45" fill="#101330" />
      <g fill="none" stroke="#666d9e" strokeWidth="8" strokeLinecap="round">
        <path d="M120 62V275l-45 28m45-28 32 30M497 85v236l45 28m-45-28-42 28M85 140v170M188 270v75m-25 16 25-16 25 16M235 144v80h138v-80" />
      </g>
      {pads.map(({ id, name, x, y, color, shape }) => (
        <g
          key={id}
          transform={"translate(" + x + " " + y + ")"}
          opacity={targets.includes(id) ? 1 : 0.35}
          stroke={targets.includes(id) ? "white" : color}
          strokeWidth={targets.includes(id) ? 6 : 3}
          fill={color}
        >
          <title>{name}</title>
          {shape === "bass" ? (
            <>
              <circle r="83" />
              <circle r="67" fill="#24254a" />
              <path d="M8-44L-26 4H-4L-13 44 27-9H5Z" stroke="none" />
            </>
          ) : shape === "drum" ? (
            <>
              <path d="M-59 0v38c0 30 118 30 118 0V0" fill="#272948" />
              <ellipse rx="59" ry="26" />
            </>
          ) : shape === "rim" ? (
            <path
              d="M-59 -28c0 35 118 35 118 0"
              fill="none"
              stroke={color}
              strokeWidth="13"
            />
          ) : shape === "pedal" ? (
            <rect
              x="-19"
              y="-40"
              width="38"
              height="84"
              rx="18"
              transform="rotate(16)"
            />
          ) : shape === "bell" ? (
            <path d="M-27 15Q0-25 27 15Z" />
          ) : (
            <ellipse rx="77" ry="19" />
          )}
        </g>
      ))}
    </svg>
  );
}
