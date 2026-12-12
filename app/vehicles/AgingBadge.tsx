import type { HTMLAttributes } from 'react'
import type { AgingBucket } from '../../lib/aging'
import { agingBucketLabel, agingBucketTone } from '../../lib/display'

// Server-safe aging badge. The text label is always rendered, so the tone
// color is never the only signal.
export default function AgingBadge({
  bucket,
  className,
  ...rest
}: { bucket: AgingBucket } & Omit<HTMLAttributes<HTMLSpanElement>, 'children'> & {
    [key: `data-${string}`]: string | undefined
  }) {
  const tone = agingBucketTone(bucket)
  const cls = `aging-badge aging-badge--${tone}${className ? ` ${className}` : ''}`
  return (
    <span className={cls} data-tone={tone} {...rest}>
      {agingBucketLabel(bucket)}
    </span>
  )
}
