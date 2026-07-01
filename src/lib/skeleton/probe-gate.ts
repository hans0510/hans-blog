export function isSkeletonProbeEnabled() {
  return (
    process.env.NODE_ENV !== "production" ||
    process.env.ENABLE_SKELETON_PROBE === "true"
  );
}
