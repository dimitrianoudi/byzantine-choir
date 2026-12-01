import type { CSSProperties } from "react";
import { GROUP_COLORS } from "@/lib/registry/config";
import type { RegistryGroup } from "@/lib/registry/types";
import styles from "@/components/registry/registry.module.css";

export default function DepartmentEmblem({
  shortName,
  group,
  className,
}: {
  shortName: string;
  group: RegistryGroup;
  className?: string;
}) {
  const colors = GROUP_COLORS[group];
  return (
    <div
      className={`${styles.emblem} ${className || ""}`}
      style={
        {
          "--accent": colors.accent,
          "--soft": colors.soft,
        } as CSSProperties
      }
      aria-hidden="true"
    >
      <span>{shortName}</span>
    </div>
  );
}
