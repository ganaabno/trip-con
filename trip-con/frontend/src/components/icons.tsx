import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

const createIcon = (path: string) =>
  function Icon({ size = 24, ...props }: IconProps) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        {...props}
      >
        <path d={path} />
      </svg>
    );
  };

export const ArrowRightIcon = createIcon("M5 12h14M13 6l6 6-6 6");
export const SparkIcon = createIcon(
  "M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3z",
);
export const ChatIcon = createIcon("M21 12a8 8 0 0 1-8 8H5l-2 2v-5");
export const CalendarIcon = createIcon("M7 3v3M17 3v3M4 8h16M5 7v13h14V7");
export const MapPinIcon = createIcon(
  "M12 21s-6-6.2-6-10a6 6 0 1 1 12 0c0 3.8-6 10-6 10zM12 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
);
export const CompassIcon = createIcon(
  "M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm3 5-6 3-3 6 6-3 3-6z",
);
export const ShieldIcon = createIcon(
  "M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-3z",
);
export const UsersIcon = createIcon(
  "M7 15a4 4 0 1 1 8 0v4H7v-4zm9-7a3 3 0 1 1 0-6 3 3 0 0 1 0 6z",
);
