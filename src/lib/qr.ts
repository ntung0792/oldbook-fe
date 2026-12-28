/** The server refuses longer texts. */
const MAX_LENGTH = 400_000
/** The longest side while searching. Larger photos only make the search slow. */
const SEARCH_SIZE = 2000

/**
 * Finds the QR code in a picture, for example a screenshot of the bank's app, and cuts off everything around it.
 * Gives a small PNG as "data:image/png;base64,...", or undefined if there is no readable QR code.
 */
export async function cutOutQrCode(file: File): Promise<string | undefined> {
  // Loaded only here, because it is large and most visits to the settings do not need it.
  const { default: jsQR } = await import('jsqr')
  const read = ({ width, height, context }: Canvas) => jsQR(context.getImageData(0, 0, width, height).data, width, height)

  const image = await createImageBitmap(file).catch(() => undefined)
  if (!image) return undefined
  const scale = Math.min(1, SEARCH_SIZE / Math.max(image.width, image.height))
  const picture = newCanvas(Math.round(image.width * scale), Math.round(image.height * scale))
  picture.context.drawImage(image, 0, 0, picture.width, picture.height)
  const found = read(picture)
  if (!found) return undefined

  const { topLeftCorner, topRightCorner, bottomLeftCorner, bottomRightCorner } = found.location
  const corners = [topLeftCorner, topRightCorner, bottomLeftCorner, bottomRightCorner]
  const left = Math.min(...corners.map(({ x }) => x))
  const top = Math.min(...corners.map(({ y }) => y))
  const size = Math.max(...corners.map(({ x }) => x - left), ...corners.map(({ y }) => y - top))
  // The corners are not exact, so a narrow strip around them is kept too.
  const strip = size * 0.03

  // A photo from a camera needs more space than a screenshot, so it may have to be smaller.
  for (const width of [600, 400, 280]) {
    const result = newCanvas(width, width)
    // Apps need some white around the code to find it.
    const margin = width * 0.04
    result.context.drawImage(
      picture.canvas,
      left - strip,
      top - strip,
      size + 2 * strip,
      size + 2 * strip,
      margin,
      margin,
      width - 2 * margin,
      width - 2 * margin,
    )
    const text = result.canvas.toDataURL('image/png')
    if (text.length <= MAX_LENGTH && read(result)?.data === found.data) return text
  }
  return undefined
}

type Canvas = ReturnType<typeof newCanvas>

/** An empty white picture. */
function newCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.fillStyle = '#fff'
  context.fillRect(0, 0, width, height)
  return { canvas, context, width, height }
}
