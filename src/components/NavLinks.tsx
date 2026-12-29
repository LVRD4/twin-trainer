"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  ["/train", "Train"],
  ["/dashboard", "Dashboard"],
  ["/scenarios", "Scenario format"],
] as const;

/** Main nav links, with the current page marked for styling and screen readers. */
export default function NavLinks() {
  const path = usePathname();
  return (
    <>
      {LINKS.map(([href, label]) => (
        <Link key={href} href={href} aria-current={path === href || path.startsWith(`${href}/`) ? "page" : undefined}>
          {label}
        </Link>
      ))}
    </>
  );
}
