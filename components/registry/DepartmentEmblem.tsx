import type { CSSProperties } from "react";
import Image from "next/image";
import { GROUP_COLORS } from "@/lib/registry/config";
import type { RegistryGroup } from "@/lib/registry/types";
import styles from "@/components/registry/registry.module.css";

export default function DepartmentEmblem({
  shortName,
  group,
  image,
  className,
}: {
  shortName: string;
  group: RegistryGroup;
  image?: string;
  className?: string;
}) {
  const colors = GROUP_COLORS[group];
  return (
    <div
      className={`${styles.emblem} ${
        image ? styles.emblemWithImage : ""
      } ${className || ""}`}
      style={
        {
          "--accent": colors.accent,
          "--soft": colors.soft,
        } as CSSProperties
      }
      aria-hidden="true"
    >
      {image ? (
        <Image
          src={image}
          alt=""
          fill
          sizes="(max-width: 640px) 88px, (max-width: 1024px) 25vw, 176px"
          className={styles.emblemImage}
        />
      ) : (
        <span>{shortName}</span>
      )}
    </div>
  );
}
