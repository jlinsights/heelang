import { BRUSHWAYS } from '@/lib/artist-profile'
import { cn } from '@/lib/utils'

interface BrushwaysTitleProps {
  className?: string
}

/**
 * 작가 이름 아래 타이틀 — "현대서예 작가그룹 브러시웨이즈의 대표작가".
 * '브러시웨이즈' 는 brushways.org 로 새 탭에서 연다. 조사 '의' 와 사이에서
 * 줄이 바뀌지 않게 묶는다.
 */
export function BrushwaysTitle({ className }: BrushwaysTitleProps) {
  return (
    <p className={cn('text-muted-foreground', className)}>
      {BRUSHWAYS.kind}{' '}
      <span className='whitespace-nowrap'>
        <a
          href={BRUSHWAYS.url}
          target='_blank'
          rel='noopener noreferrer'
          className='hit-area text-foreground underline decoration-gold underline-offset-4 transition-colors hover:decoration-foreground focus-art'
        >
          {BRUSHWAYS.name}
          <span className='sr-only'> (새 탭에서 열림)</span>
        </a>
        의
      </span>{' '}
      {BRUSHWAYS.artistRole}
    </p>
  )
}
