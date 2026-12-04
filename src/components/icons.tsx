import type { SVGProps } from "react";

export interface IconProps extends SVGProps<SVGSVGElement> {
  size?: 16 | 18;
}

function BaseIcon({
  size = 16,
  className = "",
  children,
  ...props
}: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`.trim()}
      {...props}
    >
      {children}
    </svg>
  );
}

export function IconBrandMark({ size = 18, ...props }: IconProps) {
  return (
    <BaseIcon size={size} {...props}>
      <path d="M12 3v18" />
      <path d="M5 8l7-5 7 5" />
      <path d="M5 16l7 5 7-5" />
      <circle cx="12" cy="12" r="2.25" />
    </BaseIcon>
  );
}

export function IconPlus({ size = 16, ...props }: IconProps) {
  return (
    <BaseIcon size={size} {...props}>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </BaseIcon>
  );
}

export function IconSearch({ size = 16, ...props }: IconProps) {
  return (
    <BaseIcon size={size} {...props}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </BaseIcon>
  );
}

export function IconArrowLeft({ size = 16, ...props }: IconProps) {
  return (
    <BaseIcon size={size} {...props}>
      <path d="m15 18-6-6 6-6" />
    </BaseIcon>
  );
}

export function IconArrowRight({ size = 16, ...props }: IconProps) {
  return (
    <BaseIcon size={size} {...props}>
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </BaseIcon>
  );
}

export function IconLogOut({ size = 16, ...props }: IconProps) {
  return (
    <BaseIcon size={size} {...props}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="m16 17 5-5-5-5" />
      <path d="M21 12H9" />
    </BaseIcon>
  );
}

export function IconCheck({ size = 16, ...props }: IconProps) {
  return (
    <BaseIcon size={size} {...props}>
      <path d="M20 6 9 17l-5-5" />
    </BaseIcon>
  );
}

export function IconCopy({ size = 16, ...props }: IconProps) {
  return (
    <BaseIcon size={size} {...props}>
      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </BaseIcon>
  );
}

export function IconLock({ size = 16, ...props }: IconProps) {
  return (
    <BaseIcon size={size} {...props}>
      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </BaseIcon>
  );
}

export function IconAlertCircle({ size = 16, ...props }: IconProps) {
  return (
    <BaseIcon size={size} {...props}>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8v4" />
      <path d="M12 16h.01" />
    </BaseIcon>
  );
}

export function IconBox({ size = 16, ...props }: IconProps) {
  return (
    <BaseIcon size={size} {...props}>
      <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
      <path d="m3.3 7 8.7 5 8.7-5" />
      <path d="M12 22V12" />
    </BaseIcon>
  );
}

export function IconExternalLink({ size = 16, ...props }: IconProps) {
  return (
    <BaseIcon size={size} {...props}>
      <path d="M15 3h6v6" />
      <path d="M10 14 21 3" />
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    </BaseIcon>
  );
}
