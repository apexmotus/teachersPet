import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCircleNotch } from '@fortawesome/free-solid-svg-icons'
import { cn } from '@/lib/utils'

function Spinner({ className }: { className?: string }) {
  return (
    <span role="status" aria-label="Loading" className={cn('inline-flex', className)}>
      <FontAwesomeIcon icon={faCircleNotch} spin />
    </span>
  )
}

export { Spinner }
