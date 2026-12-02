import { describe, expect, it } from 'vitest'
import { ImageError, MAX_IMAGE_EDGE, fitWithin, prepareImage } from './images'

describe('fitWithin', () => {
  it('leaves small images alone', () => {
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 })
    expect(fitWithin(MAX_IMAGE_EDGE, 10)).toEqual({ width: MAX_IMAGE_EDGE, height: 10 })
  })

  it('scales the longest edge down, keeping the aspect ratio', () => {
    expect(fitWithin(4032, 3024)).toEqual({ width: 1600, height: 1200 })
    expect(fitWithin(3024, 4032)).toEqual({ width: 1200, height: 1600 })
    expect(fitWithin(8000, 1000)).toEqual({ width: 1600, height: 200 })
  })

  it('never collapses a side to zero', () => {
    expect(fitWithin(100_000, 10)).toEqual({ width: 1600, height: 1 })
  })
})

describe('prepareImage', () => {
  it('rejects files that are not images', async () => {
    const file = new File(['x'], 'notes.pdf', { type: 'application/pdf' })
    await expect(prepareImage(file)).rejects.toThrow(ImageError)
  })

  it('rejects oversized files before decoding', async () => {
    const file = new File(['x'], 'huge.jpg', { type: 'image/jpeg' })
    Object.defineProperty(file, 'size', { value: 31 * 1024 * 1024 })
    await expect(prepareImage(file)).rejects.toThrow(/larger than 30 MB/)
  })
})
