import Image from "next/image";

/**
 * The real CHV Host logo.
 * On dark surfaces it is drawn as two layers (scripts/make-logo-layers.mjs): the white
 * lettering, plus the blue parts used as a mask over the theme gradient, so the logo
 * follows the colour theme picked in the header. The default theme looks like the original.
 */
export function BrandLogo({
  className = "h-12 w-auto",
  priority = false,
  onDark = false,
}: {
  className?: string;
  priority?: boolean;
  /** true on navy surfaces: white lettering + theme-coloured mark */
  onDark?: boolean;
}) {
  if (!onDark) {
    return (
      <Image src="/brand/logo.png" alt="CHV Host" width={1065} height={780} priority={priority} className={className} sizes="(max-width: 640px) 120px, 200px" />
    );
  }
  return (
    <span className={`relative inline-block aspect-[1065/780] ${className}`}>
      <span aria-hidden className="logo-tint absolute inset-0" />
      <Image
        src="/brand/logo-white.png"
        alt="CHV Host"
        width={1065}
        height={780}
        priority={priority}
        className="relative h-full w-full"
        sizes="(max-width: 640px) 120px, 200px"
      />
    </span>
  );
}
