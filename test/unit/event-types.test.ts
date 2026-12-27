import type { H3Event as H3EventV1 } from 'h3'
import type { H3Event as H3EventV2 } from 'h3-v2'
import { describe, expectTypeOf, it } from 'vitest'
import type { CreateImageOptions, ImageRequestEvent } from '../../src/types/image'

// These assertions are checked by `pnpm test:types`
describe('ImageRequestEvent', () => {
  it('accepts h3 v1 events (Nitro v2)', () => {
    expectTypeOf<H3EventV1>().toExtend<ImageRequestEvent>()
    expectTypeOf<H3EventV1>().toExtend<NonNullable<CreateImageOptions['event']>>()
  })

  it('accepts h3 v2 events (Nitro v3)', () => {
    expectTypeOf<H3EventV2>().toExtend<ImageRequestEvent>()
    expectTypeOf<H3EventV2>().toExtend<NonNullable<CreateImageOptions['event']>>()
  })

  it('rejects unrelated objects', () => {
    expectTypeOf<{ foo: number }>().not.toExtend<ImageRequestEvent>()
  })
})
