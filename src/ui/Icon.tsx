const paths = {
  Sequencer: "M3 3H21V21H3ZM3 12H21M12 3V21",
  Play: "M6 4L20 12L6 20Z",
  Home: "M3 10 12 3 21 10V21H15V14H9V21H3Z",
  "Free Play":
    "M3 10Q12 14 21 10V19Q12 23 3 19ZM3 10Q12 6 21 10M6 2L11 8M20 2L14 8M6 12L10 20L15 12L19 19",
  Learn: "M2 5Q7 3 12 6Q17 3 22 5V20Q17 18 12 21Q7 18 2 20ZM12 6V21",
  "Play Along":
    "M9 17V5L21 3V15M9 17a3.5 3 0 1 1-7 0a3.5 3 0 1 1 7 0M21 15a3.5 3 0 1 1-7 0a3.5 3 0 1 1 7 0M9 9L21 7",
  Settings:
    "M3 6H9M13 6H21M3 17H13M17 17H21M13 6a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0M18 17a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0",
  plug: "M6 8H18V12a6 6 0 0 1-12 0ZM9 3V8M15 3V8M12 18V22",
  mute: "M2 9H6L12 4V20L6 15H2ZM16 10L21 15M21 10L16 15",
  arrow: "M4 12H20M14 6L20 12L14 18",
};
export function Icon({
  name,
  size = 21,
}: {
  name: keyof typeof paths;
  size?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="2"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
