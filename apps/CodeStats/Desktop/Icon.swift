import AppKit

// Render the code brackets and three columns at each native icon resolution.
for size in [16, 32, 128, 256, 512] {
    for scale in [1, 2] {
        let pixels = size * scale
        let bitmap = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: pixels,
            pixelsHigh: pixels, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true,
            isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
        let context = NSGraphicsContext(bitmapImageRep: bitmap)!
        NSGraphicsContext.current = context
        let factor = CGFloat(pixels) / 1024
        context.cgContext.scaleBy(x: factor, y: factor)
        let tile = NSBezierPath(roundedRect: NSMakeRect(92, 92, 840, 840), xRadius: 194, yRadius: 194)
        let dark = NSColor(srgbRed: 0.03, green: 0.20, blue: 0.26, alpha: 1)
        let light = NSColor(srgbRed: 0.01, green: 0.52, blue: 0.47, alpha: 1)
        NSGradient(starting: dark, ending: light)!.draw(in: tile, angle: 65)
        NSColor.white.setStroke()
        for side: CGFloat in [-1, 1] {
            let path = NSBezierPath()
            path.move(to: NSMakePoint(512 + side * 209, 654))
            path.line(to: NSMakePoint(512 + side * 320, 512))
            path.line(to: NSMakePoint(512 + side * 209, 370))
            path.lineCapStyle = .round
            path.lineJoinStyle = .round
            path.lineWidth = 53
            path.stroke()
        }
        NSColor(srgbRed: 0.54, green: 0.99, blue: 0.84, alpha: 1).setFill()
        for (index, height) in [160, 280, 410].enumerated() {
            let rect = NSMakeRect(CGFloat(362 + 114 * index), 307, 72, CGFloat(height))
            NSBezierPath(roundedRect: rect, xRadius: 29, yRadius: 29).fill()
        }
        context.flushGraphics()
        let suffix = scale == 2 ? "@2x" : ""
        let file = "icon_\(size)x\(size)\(suffix).png"
        let folder = URL(fileURLWithPath: CommandLine.arguments[1])
        try bitmap.representation(using: .png, properties: [:])!.write(to: folder.appendingPathComponent(file))
    }
}
